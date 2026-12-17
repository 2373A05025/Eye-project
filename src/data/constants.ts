import { Exercise, FoodItem } from '../types';

export const EYE_EXERCISES: Exercise[] = [
  {
    id: '20-20-20',
    name: '20-20-20 Distant Focus',
    tagline: 'Standard ciliary muscle relaxation recommended by the American Academy of Ophthalmology',
    category: 'focus',
    durationSeconds: 20,
    instructions: [
      'Look away from your screen and computer monitors.',
      'Fix your gaze on an object at least 20 feet (6 meters) away, such as out a window or down a long hallway.',
      'Keep your gaze relaxed and steady without squinting.',
      'Take slow, deep breaths while your eye muscles unwind.'
    ],
    benefits: 'Relaxes ciliary muscles responsible for near-point accommodation and prevents digital eye spasm.',
    difficulty: 'Easy',
    icon: 'Eye',
  },
  {
    id: 'palming',
    name: 'Palming Warmth Relaxation',
    tagline: 'Deep visual rest using gentle thermal therapy from your palms',
    category: 'relaxation',
    durationSeconds: 60,
    instructions: [
      'Rub your palms vigorously together until they feel pleasantly warm.',
      'Gently cup your warm hands over your closed eyes without applying pressure to the eyeballs.',
      'Rest the heels of your palms on your cheekbones and cross your fingers over your forehead.',
      'Breathe slowly in total soothing darkness for 60 seconds.'
    ],
    benefits: 'Blocks all photoreceptor stimulation and increases ocular microcirculation through soothing gentle warmth.',
    difficulty: 'Easy',
    icon: 'Sparkles',
  },
  {
    id: 'figure-eight',
    name: 'Figure-Eight (Infinity Tracking)',
    tagline: 'Dynamic extraocular muscle flexibility & coordination exercise',
    category: 'mobility',
    durationSeconds: 45,
    instructions: [
      'Imagine a large horizontal figure eight (∞) about 10 feet in front of you.',
      'Trace the figure-eight slowly with your eyes without moving your head.',
      'Follow the animated guide dot smoothly around the curves.',
      'After half the duration, reverse direction to balance all four rectus and two oblique eye muscles.'
    ],
    benefits: 'Improves tracking coordination of rectus and oblique eye muscles, preventing stiffness from static gaze.',
    difficulty: 'Moderate',
    icon: 'Activity',
  },
  {
    id: 'near-far',
    name: 'Near & Far Focus Shift',
    tagline: 'Dynamic accommodative flex training for the lens & ciliary body',
    category: 'focus',
    durationSeconds: 60,
    instructions: [
      'Hold your thumb or finger about 10 inches (25 cm) in front of your nose.',
      'Focus clearly on your thumb for 5 seconds until sharp details appear.',
      'Shift your focus to a distant object across the room (15-20 feet away) for 5 seconds.',
      'Alternate rhythmically between near and far focus targets.'
    ],
    benefits: 'Strengthens accommodative flexibility of the crystalline lens and prevents convergence fatigue.',
    difficulty: 'Moderate',
    icon: 'Maximize2',
  },
  {
    id: 'eye-rolling',
    name: 'Clockwise & Counter-Clockwise Eye Rolls',
    tagline: 'Full range of motion stretch for fatigued ocular muscles',
    category: 'mobility',
    durationSeconds: 45,
    instructions: [
      'Sit upright and relax your neck and shoulders.',
      'Look straight up toward the ceiling, then smoothly circle your eyes clockwise: 3 o\'clock, 6 o\'clock, 9 o\'clock, 12 o\'clock.',
      'Perform 5 full smooth circles in clockwise direction.',
      'Reverse direction and perform 5 full circles counter-clockwise.'
    ],
    benefits: 'Relieves orbital tension and stretches all six extraocular motor muscles.',
    difficulty: 'Easy',
    icon: 'RotateCw',
  },
  {
    id: 'blinking-workout',
    name: 'Conscious Blinking & Lubrication',
    tagline: 'Restores tear film lipid layer and prevents evaporative dry eye',
    category: 'lubrication',
    durationSeconds: 30,
    instructions: [
      'Close your eyes gently for 2 seconds, then open normally.',
      'Close your eyes again, gently squeezing your eyelids together for 2 seconds to stimulate Meibomian oil glands.',
      'Open your eyes and look relaxed.',
      'Perform 10 conscious, full-closure blinks with the rhythmic pulse on screen.'
    ],
    benefits: 'Activates Meibomian glands along the eyelid margin to spread protective lipid tear film across the cornea.',
    difficulty: 'Easy',
    icon: 'Droplets',
  }
];

export const EYE_FOODS: FoodItem[] = [
  {
    id: 'spinach-kale',
    name: 'Spinach & Dark Leafy Greens',
    category: 'Vegetables',
    nutrients: ['Lutein', 'Zeaxanthin', 'Vitamin C', 'Beta-Carotene'],
    keyNutrient: 'Lutein & Zeaxanthin',
    relevance: 'Act as natural internal sunglasses by depositing macular pigment that filters harmful high-energy blue light.',
    servingSuggestion: 'Lightly steamed with olive oil (healthy fats significantly increase carotenoid absorption) or in fresh smoothies.',
    icon: '🥬',
    dietType: 'Vegan',
  },
  {
    id: 'carrots',
    name: 'Carrots & Sweet Potatoes',
    category: 'Vegetables',
    nutrients: ['Beta-Carotene', 'Vitamin A', 'Fiber', 'Potassium'],
    keyNutrient: 'Beta-Carotene (Pro-Vitamin A)',
    relevance: 'Essential precursor to rhodopsin, the photopigment in rod cells responsible for vision in low-light and night conditions.',
    servingSuggestion: 'Roasted carrot sticks, fresh carrot juice, or baked sweet potato wedges.',
    icon: '🥕',
    dietType: 'Vegan',
  },
  {
    id: 'eggs',
    name: 'Free-Range Eggs',
    category: 'Proteins',
    nutrients: ['Lutein', 'Zeaxanthin', 'Zinc', 'Vitamin E', 'Vitamin A'],
    keyNutrient: 'Bioavailable Lutein + Zinc',
    relevance: 'Egg yolk contains high levels of lutein and zeaxanthin combined with dietary fats for peak bioavailability, plus zinc for retinal health.',
    servingSuggestion: 'Poached or soft-boiled eggs for breakfast, keeping the yolk runny to preserve heat-sensitive antioxidants.',
    icon: '🥚',
    dietType: 'Vegetarian',
  },
  {
    id: 'citrus',
    name: 'Oranges, Lemons & Grapefruit',
    category: 'Fruits',
    nutrients: ['Vitamin C', 'Bioflavonoids', 'Folate', 'Potassium'],
    keyNutrient: 'Vitamin C (Ascorbic Acid)',
    relevance: 'Potent antioxidant found in high concentrations in the aqueous humor, supporting collagen in corneal tissue and blood vessels.',
    servingSuggestion: 'Fresh orange slices, infused lemon water, or half a ruby grapefruit in the morning.',
    icon: '🍊',
    dietType: 'Vegan',
  },
  {
    id: 'walnuts-almonds',
    name: 'Walnuts, Almonds & Chia Seeds',
    category: 'Nuts & Seeds',
    nutrients: ['Vitamin E (Alpha-tocopherol)', 'Omega-3 ALA', 'Zinc'],
    keyNutrient: 'Vitamin E & ALA',
    relevance: 'Fat-soluble antioxidant that protects polyunsaturated fatty acids in retinal cell membranes from free radical oxidation.',
    servingSuggestion: 'A handful (30g) of mixed raw almonds and walnuts as a wholesome afternoon desk snack.',
    icon: '🥜',
    dietType: 'Vegan',
  },
  {
    id: 'salmon-tuna',
    name: 'Wild Salmon & Fatty Fish',
    category: 'Proteins',
    nutrients: ['Omega-3 DHA', 'Omega-3 EPA', 'Vitamin D', 'Protein'],
    keyNutrient: 'DHA (Docosahexaenoic Acid)',
    relevance: 'DHA constitutes over 50% of the total lipid content in retinal photoreceptors and actively supports tear production in Meibomian glands.',
    servingSuggestion: 'Grilled salmon fillet with herbs or sardines on whole-grain toast twice weekly.',
    icon: '🐟',
    dietType: 'Non-Vegetarian',
  },
  {
    id: 'blueberries',
    name: 'Blueberries & Bilberries',
    category: 'Fruits',
    nutrients: ['Anthocyanins', 'Resveratrol', 'Vitamin K', 'Vitamin C'],
    keyNutrient: 'Anthocyanins',
    relevance: 'Polyphenolic compounds that enhance microvascular blood flow to the optic nerve and accelerate rhodopsin regeneration.',
    servingSuggestion: 'Fresh or frozen blueberries added to Greek yogurt, oatmeal, or chia pudding.',
    icon: '🫐',
    dietType: 'Vegan',
  },
  {
    id: 'bell-peppers',
    name: 'Red & Yellow Bell Peppers',
    category: 'Vegetables',
    nutrients: ['Vitamin C', 'Capsanthin', 'Zeaxanthin', 'Vitamin B6'],
    keyNutrient: 'Vitamin C & Zeaxanthin',
    relevance: 'Contains more vitamin C per calorie than almost any fruit, protecting fragile retinal capillaries from oxidative stress.',
    servingSuggestion: 'Crunchy raw pepper slices with hummus or stir-fried in olive oil.',
    icon: '🫑',
    dietType: 'Vegan',
  }
];

export const DAILY_TIPS = [
  {
    id: 1,
    title: 'Maintain the 50-70cm Rule',
    description: 'Keep your screen roughly an arm’s length away (50–70 cm). The top of your screen should be at or slightly below eye level.',
    icon: 'Monitor',
    tag: 'Ergonomics'
  },
  {
    id: 2,
    title: 'Avoid Harsh Screen Glare',
    description: 'Position your computer away from unshaded windows. Use ambient indirect room lighting so your pupils do not over-constrict.',
    icon: 'Sun',
    tag: 'Lighting'
  },
  {
    id: 3,
    title: 'Increase Text Scaling',
    description: 'If you find yourself leaning forward or squinting, scale up UI fonts to 110%-125% instead of creeping closer to the glass.',
    icon: 'Type',
    tag: 'Accessibility'
  },
  {
    id: 4,
    title: 'Blink Intentionally While Coding',
    description: 'Screen users blink 60% less often (around 4–6 times/min vs 15 times/min normally). Remind yourself to blink completely.',
    icon: 'Eye',
    tag: 'Hydration'
  },
  {
    id: 5,
    title: 'Use Warm Color Temperature at Night',
    description: 'Reduce high-energy blue-violet wavelengths in the late evening to safeguard circadian melatonin synthesis and eye comfort.',
    icon: 'Moon',
    tag: 'Circadian'
  }
];
