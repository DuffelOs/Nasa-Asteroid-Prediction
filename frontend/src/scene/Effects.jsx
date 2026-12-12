import { Bloom, EffectComposer, Noise, ToneMapping, Vignette } from '@react-three/postprocessing';
import { BlendFunction, ToneMappingMode } from 'postprocessing';
import { prefersReducedMotion } from './motion.js';

/**
 * Post-processing: bloom on anything brighter than white (only the Sun is), a vignette,
 * and fine film grain. The grain is animated, so it's left out for reduced motion.
 * The composer renders without tone mapping, so it's applied here as the last step.
 */
export default function Effects() {
  const grain = !prefersReducedMotion();
  return (
    <EffectComposer multisampling={4}>
      <Bloom mipmapBlur luminanceThreshold={1} luminanceSmoothing={0.2} intensity={1.15} radius={0.78} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <Vignette offset={0.3} darkness={0.7} />
      <Noise premultiply blendFunction={BlendFunction.SCREEN} opacity={grain ? 0.45 : 0} />
    </EffectComposer>
  );
}
