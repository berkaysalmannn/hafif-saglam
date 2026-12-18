/**
 * Scientific (Latin) names, shown as the main muscle name in every language.
 * Regions of one muscle use the standard part names (pars clavicularis, ...).
 */
export const LATIN: Record<string, string> = {
  chest_upper: 'Pectoralis major (pars clavicularis)',
  chest_mid: 'Pectoralis major (pars sternocostalis)',
  chest_lower: 'Pectoralis major (pars abdominalis)',
  front_delts: 'Deltoideus (pars clavicularis)',
  side_delts: 'Deltoideus (pars acromialis)',
  rear_delts: 'Deltoideus (pars spinalis)',
  rotator_cuff: 'Rotator cuff (supraspinatus, infraspinatus, teres minor, subscapularis)',
  biceps: 'Biceps brachii',
  brachialis: 'Brachialis',
  triceps: 'Triceps brachii',
  brachioradialis: 'Brachioradialis',
  forearm_flexors: 'Flexores antebrachii',
  forearm_extensors: 'Extensores antebrachii',
  upper_traps: 'Trapezius (pars descendens)',
  mid_traps: 'Trapezius (pars transversa)',
  lower_traps: 'Trapezius (pars ascendens)',
  rhomboids: 'Rhomboideus major et minor',
  lats: 'Latissimus dorsi',
  teres_major: 'Teres major',
  lower_back: 'Erector spinae',
  abs: 'Rectus abdominis',
  obliques: 'Obliquus externus abdominis',
  deep_core: 'Transversus abdominis',
  serratus: 'Serratus anterior',
  hip_flexors: 'Iliopsoas',
  quads: 'Quadriceps femoris',
  hamstrings: 'Ischiocrurales (biceps femoris, semitendinosus, semimembranosus)',
  adductors: 'Adductores',
  glute_max: 'Gluteus maximus',
  glute_med: 'Gluteus medius',
  gastrocnemius: 'Gastrocnemius',
  soleus: 'Soleus',
  tibialis: 'Tibialis anterior',
  neck: 'Sternocleidomastoideus',
}

/** Short form for tight spots (lists, chips): drops the parenthesised detail. */
export function shortLatin(name: string): string {
  return name.replace(/\s*\(.*\)$/, '')
}
