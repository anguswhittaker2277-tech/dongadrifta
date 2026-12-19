// The parked machinery has thousands of parts. Check their local transforms
// in a flat list before asking Three to update an entire model. Doors and
// implements can move even while the chassis is parked.
export function cacheParkedModel(root, moving) {
  const update=root.updateMatrixWorld;
  const poses=[];
  let valid=false, count=0;

  function remember(node) {
    const a=poses[count] ||= {};
    count++;
    a.node=node;
    a.parent=node.parent;
    a.children=node.children.length;
    a.auto=node.matrixAutoUpdate;
    if (!a.auto) {
      if (!a.matrix) a.matrix=node.matrix.clone();
      else a.matrix.copy(node.matrix);
      return;
    }
    const p=node.position, q=node.quaternion, s=node.scale;
    a.p=p; a.q=q; a.s=s;
    a.x=p.x; a.y=p.y; a.z=p.z;
    a.qx=q.x; a.qy=q.y; a.qz=q.z; a.qw=q.w;
    a.sx=s.x; a.sy=s.y; a.sz=s.z;
  }

  function unchanged() {
    for (let i=0;i<poses.length;i++) {
      const a=poses[i], node=a.node;
      if (node.parent!==a.parent || node.children.length!==a.children || node.matrixAutoUpdate!==a.auto) return false;
      if (!a.auto) {
        if (!a.matrix.equals(node.matrix)) return false;
        continue;
      }
      const p=a.p, q=a.q, s=a.s;
      if (a.x!==p.x || a.y!==p.y || a.z!==p.z ||
          a.qx!==q.x || a.qy!==q.y || a.qz!==q.z || a.qw!==q.w ||
          a.sx!==s.x || a.sy!==s.y || a.sz!==s.z) return false;
    }
    return true;
  }

  // Only the listed machine roots use this path. Preserve forced updates,
  // animation and physics, and use the standard path outside the yard.
  root.updateMatrixWorld=function(force) {
    if (force || moving() || !this.parent?.isScene) {
      valid=false;
      return update.call(this,true);
    }
    if (valid && unchanged()) return;
    update.call(this,true);
    count=0;
    this.traverse(remember);
    poses.length=count;
    valid=true;
  };
}
