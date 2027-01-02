import * as THREE from 'three'

/**
 * Three.js cannot garbage-collect GPU resources; every geometry, material and
 * texture must be released explicitly. This walks a subtree and disposes all
 * three, including textures reachable through arbitrary material slots
 * (`map`, `normalMap`, `envMap`, custom uniforms, …) rather than a hardcoded list.
 */
export function disposeSubtree(root: THREE.Object3D): void {
  const seenGeometries = new Set<THREE.BufferGeometry>()
  const seenMaterials = new Set<THREE.Material>()
  const seenTextures = new Set<THREE.Texture>()

  root.traverse((obj) => {
    if (obj instanceof THREE.InstancedMesh) obj.dispose()

    const mesh = obj as Partial<THREE.Mesh> & Partial<THREE.Points> & Partial<THREE.Line>
    if (mesh.geometry && !seenGeometries.has(mesh.geometry)) {
      seenGeometries.add(mesh.geometry)
      mesh.geometry.dispose()
    }

    const material = (obj as Partial<THREE.Mesh>).material
    if (!material) return
    const list = Array.isArray(material) ? material : [material]
    for (const mat of list) {
      if (seenMaterials.has(mat)) continue
      seenMaterials.add(mat)
      disposeMaterial(mat, seenTextures)
    }
  })
}

function disposeMaterial(material: THREE.Material, seenTextures: Set<THREE.Texture>): void {
  for (const value of Object.values(material)) {
    if (value instanceof THREE.Texture && !seenTextures.has(value)) {
      seenTextures.add(value)
      value.dispose()
    }
  }
  // Shader materials hide textures inside uniforms, where Object.values misses them.
  const uniforms = (material as Partial<THREE.ShaderMaterial>).uniforms
  if (uniforms) {
    for (const uniform of Object.values(uniforms)) {
      if (uniform?.value instanceof THREE.Texture && !seenTextures.has(uniform.value)) {
        seenTextures.add(uniform.value)
        uniform.value.dispose()
      }
    }
  }
  material.dispose()
}
