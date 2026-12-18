// Bake a hemispherical texture of cumulus clouds for the sky and water shaders.
// g++ -O3 -std=c++17 -fopenmp tools/clouds.cpp -o clouds
// ./clouds | convert ppm:- -sampling-factor 4:4:4 -quality 95 clouds-v1.jpg
// RGB stores optical coverage, sunlight scattered toward the viewer and the
// density of a separate layer of stratus. No colour or time of day is baked in.
#include <cmath>
#include <cstdio>
#include <cstdint>
#include <algorithm>

constexpr int N = 768, H = 64, W = 3072;
struct Cell { float fog, light; };
static Cell grid[H][N][N];
static unsigned char pixels[W/4][W][3];

float sat(float a) { return std::clamp(a,0.f,1.f); }
float mix(float a, float b, float t) { return a + t*(b-a); }
float smooth(float x) { return x*x*(3-2*x); }
float random3(int x, int z, int y) {
    uint32_t n = x*2654435761u + z*197198491u + y*1013904223u;
    n ^= n >> 16; n *= 0x7feb352d; n ^= n >> 15; n *= 0x846ca68b; n ^= n >> 16;
    return n / 4294967296.f;
}
float noise(float x,float z,float y,int f) {
    float k = float(f)/N;
    x *= k; z *= k; y *= k;
    int i = floorf(x), j = floorf(z), l = floorf(y);
    float a = smooth(x-i), b = smooth(z-j), c = smooth(y-l);
    auto layer = [&](int h) {
        auto row = [&](int v) {
            return mix(random3(i%f,v%f,h), random3((i+1)%f,v%f,h),a);
        };
        return mix(row(j),row(j+1),b);
    };
    return mix(layer(l), layer(l+1), c);
}
float cloud(float x,float z,float y) {
    // Broad weather systems with lofted tops, a flat condensation level,
    // and small rolling eddies breaking up the edges.
    float p=x+2*N, q=z+2*N;
    float body = 0.45f*noise(p,q,23,5) + 0.55f*noise(p,q,31,12);
    p += 13*noise(x,z,y,33) + 0.25f*y;
    q += 13*noise(x,z,y+93,33);
    float d = 0.54f*body + 0.24f*noise(p,q,y+5,23) + 0.115f*noise(p,q,y,46)
            + 0.06f*noise(p,q,y,92) + 0.03f*noise(p,q,y,184) + 0.015f*noise(p,q,y,368);
    d -= 0.52f + 0.21f*std::exp(-y*0.32f) + 0.23f*(y/H)*(y/H);
    return 0.32f*sat(d*12);
}
void bake() {
    #pragma omp parallel for
    for (int z=0; z<N; ++z) for (int x=0; x<N; ++x) {
        float depth=0;
        for (int y=H-1; y>=0; --y) {
            float d=cloud(x,z,y);
            depth += d;
            grid[y][z][x]={d,depth};
        }
    }
    #pragma omp parallel for
    for (int z=0; z<N; ++z) {
        float depth[N]={}, next[N];
        for (int y=H-1; y>=0; --y) {
            for (int x=0; x<N; ++x) {
                auto &c=grid[y][z][x];
                float shadow=mix(depth[(x+1)%N],depth[(x+2)%N],0.35f);
                next[x]=shadow+1.68f*c.fog;
                c.light=0.23f*std::exp(-c.light*0.44f)+0.55f*std::exp(-shadow*1.2f)+0.22f*std::exp(-shadow*0.14f);
            }
            std::copy(next,next+N,depth);
        }
    }
}
Cell sample(float x,float z,float y) {
    int i=int(x)%N, j=int(z)%N, k=int(y);
    float a=x-int(x), b=z-int(z), c=y-k;
    auto lerp=[](Cell p, Cell q, float t) { return Cell{mix(p.fog,q.fog,t),mix(p.light,q.light,t)}; };
    auto slice=[&](int h) {
        auto row=[&](int v) { return lerp(grid[h][v][i],grid[h][v][(i+1)%N],a); };
        return lerp(row(j),row((j+1)%N),b);
    };
    return lerp(slice(k),slice(k+1),c);
}
void ray(int i,int j) {
    float yaw=(i+0.5f-W/2)*6.2831853f/W, alt=(W/4-j-0.5f)*6.2831853f/W;
    float dx=cosf(yaw)*cosf(alt), dz=sinf(yaw)*cosf(alt), dy=std::max(0.04f,sinf(alt));
    float x=8*N+333+dx*92/dy, z=8*N+212+dz*92/dy;
    float stride=std::max(0.65f, 0.12f/dy), y=stride*dy*0.5f;
    float trans=1, light=0;
    for (; y<H-1 && trans>0.003f; y+=dy*stride, x+=dx*stride, z+=dz*stride) {
        auto s=sample(x,z,y);
        float scatter=trans*(1-std::exp(-s.fog*stride));
        light+=scatter*s.light;
        trans-=scatter;
    }
    float p=8*N+dx*67/dy, q=8*N+dz*67/dy;
    float warp=noise(p,q,300,29)*17;
    float deck=0, w=0.48f;
    for (int f=8; f<=512; f*=2) { deck+=noise(p+warp,q+warp,330,f)*w; w*=0.53f; }
    auto pixel=pixels[j][i];
    pixel[0]=std::round(255*sat(1-trans));
    pixel[1]=std::round(255*sat(light));
    pixel[2]=std::round(255*sat(deck));
}
int main() {
    bake();
    #pragma omp parallel for schedule(dynamic)
    for (int j=0; j<W/4; ++j) for (int i=0; i<W; ++i) ray(i,j);
    printf("P6\n%d %d\n255\n",W,W/4);
    fwrite(pixels,1,sizeof pixels,stdout);
}
