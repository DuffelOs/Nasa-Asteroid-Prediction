import { useMemo } from 'react';
import { AdditiveBlending, CanvasTexture, SRGBColorSpace } from 'three';

/** A soft radial glow, drawn once into a small canvas and used as a sprite texture. */
function useGlowTexture() {
  return useMemo(() => {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, 'rgba(255, 236, 190, 0.9)');
    g.addColorStop(0.25, 'rgba(255, 207, 122, 0.35)');
    g.addColorStop(1, 'rgba(255, 207, 122, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    return texture;
  }, []);
}

export default function Sun() {
  const glow = useGlowTexture();
  return (
    <group>
      <mesh>
        <sphereGeometry args={[0.4, 32, 32]} />
        {/* Brighter than white, so it's the one thing the bloom pass picks up. */}
        <meshBasicMaterial color={[3.4, 2.9, 2.2]} toneMapped={false} />
      </mesh>
      <sprite scale={[3.6, 3.6, 1]}>
        <spriteMaterial map={glow} blending={AdditiveBlending} depthWrite={false} transparent />
      </sprite>
      <pointLight intensity={2.2} decay={0} color="#fff4e0" />
    </group>
  );
}
