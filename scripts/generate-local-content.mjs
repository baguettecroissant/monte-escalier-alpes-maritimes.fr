#!/usr/bin/env node
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const communesPath = join(__dirname, '..', 'src', 'data', 'communes.json');

if (!existsSync(communesPath)) {
  console.error('communes.json not found. Run fetch-cities.mjs first.');
  process.exit(1);
}

const communes = JSON.parse(readFileSync(communesPath, 'utf-8'));

// Seeded random helper
function hash(slug, seed = 0) {
  let h = seed * 31 + 2166136261;
  for (let i = 0; i < slug.length; i++) {
    h ^= slug.charCodeAt(i);
    h += (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24);
  }
  return (h >>> 0);
}

function pick(slug, seed, arr) {
  return arr[hash(slug, seed) % arr.length];
}

function pickN(slug, seed, arr, n) {
  const indices = [];
  const used = new Set();
  let s = seed;
  while (indices.length < n && indices.length < arr.length) {
    const idx = hash(slug, s) % arr.length;
    if (!used.has(idx)) { indices.push(idx); used.add(idx); }
    s++;
  }
  return indices.map(i => arr[i]);
}

// Micro-regions classification (same as toiture but with stairlift-related attributes)
const MICRO_REGIONS = {
  'littoral-riviera': {
    label: 'Littoral de la Riviera',
    description: 'résidences en bord de mer et villas côtières exposées aux embruns',
    climate: 'climat maritime ensoleillé et humide',
    housingType: 'appartements en duplex avec escaliers étroits, résidences de standing et villas contemporaines de bord de mer',
    accessibilityChallenge: 'escaliers collectifs ou intérieurs de copropriété parfois très étroits et exposés au sel marin exigeant des rails en alliage traité anticorrosion',
    communes: [
      'nice', 'antibes', 'cannes', 'cagnes-sur-mer', 'saint-laurent-du-var', 
      'menton', 'vallauris', 'mandelieu-la-napoule', 'villeneuve-loubet', 
      'roquebrune-cap-martin', 'villefranche-sur-mer', 'cap-d-ail', 
      'beaulieu-sur-mer', 'eze', 'la-trinite', 'beausoleil', 'saint-andre-de-la-roche'
    ]
  },
  'moyen-pays-collines': {
    label: 'Moyen-Pays & Collines Azuréennes',
    description: 'villas et bastides en colline à plusieurs niveaux',
    climate: 'relief vallonné et villas provençales d\'architecte à étages',
    housingType: 'bastides traditionnelles en pierre, maisons provençales à plusieurs niveaux et villas avec escaliers en colimaçon ou extérieurs en restanques',
    accessibilityChallenge: 'escaliers courbes en marbre ou carrelage, souvent larges mais présentant des angles complexes et des paliers intermédiaires',
    communes: [
      'grasse', 'le-cannet', 'mougins', 'vence', 'carros', 'valbonne', 
      'mouans-sartoux', 'biot', 'peymeinade', 'pegomas', 'la-colle-sur-loup', 
      'roquefort-les-pins', 'la-gaude', 'la-roquette-sur-siagne', 'tourrette-levens', 
      'saint-jeannet', 'gattieres', 'le-rouret', 'tourrettes-sur-loup', 
      'saint-cezaire-sur-siagne', 'chateauneuf-grasse', 'saint-martin-du-var', 
      'colomars', 'auribeau-sur-siagne', 'le-tignet', 'saint-paul-de-vence', 
      'la-turbie', 'le-bar-sur-loup', 'opio', 'aspremont', 'falicon', 'drap'
    ]
  },
  'arriere-pays-montagne': {
    label: 'Arrière-Pays & Reliefs du Mercantour',
    description: 'maisons de village perchées et chalets de montagne',
    climate: 'relief montagneux rude avec hivers froids',
    housingType: 'maisons de village typiques en pierre aux escaliers raides et étroits, granges rénovées et chalets de montagne à fort dénivelé',
    accessibilityChallenge: 'escaliers très escarpés, souvent en bois massif ou en pierre brute, nécessitant des fixations spéciales robustes et des rails rétractables',
    communes: [
      'contes', 'levens', 'sospel', 'saint-vallier-de-thiey', 'l-escarene', 
      'breil-sur-roya', 'peille'
    ]
  }
};

function getMicroRegion(slug) {
  for (const [key, region] of Object.entries(MICRO_REGIONS)) {
    if (region.communes.includes(slug)) return key;
  }
  const c = communes.find(c => c.slug === slug);
  if (!c) return 'moyen-pays-collines';
  const lat = c.latitude || 43.7;
  if (lat > 43.85) return 'arriere-pays-montagne';
  if (lat < 43.6) return 'littoral-riviera';
  return 'moyen-pays-collines';
}

const LANDMARKS_DB = {
  'nice': ['la colline de Cimiez et la Promenade des Anglais', 'le Vieux-Nice et la colline du Château'],
  'cannes': ['la Croisette et le Suquet', 'les collines de la Californie et le Palais des Festivals'],
  'antibes': ['le Cap d\'Antibes et le vieil Antibes', 'le Fort Carré et les ruelles historiques'],
  'grasse': ['les ruelles historiques des parfumeurs et le centre médiéval', 'le grand théâtre et les villas grassoises'],
  'menton': ['la basilique Saint-Michel et les jardins d\'agrumes', 'la vieille ville face à la frontière italienne'],
  'vence': ['la cité médiévale et la chapelle Matisse', 'les remparts historiques et le col de Vence'],
  'mougins': ['le vieux village perché d\'artistes', 'l\'étang de Fontmerle et le Val de Mougins'],
  'saint-paul-de-vence': ['les remparts médiévaux et la Fondation Maeght', 'les galeries d\'art du village historique'],
  'villefranche-sur-mer': ['la rade majestueuse et la citadelle', 'les façades colorées du front de mer'],
  'roquebrune-cap-martin': ['le château Grimaldi et l\'olivier millénaire', 'le sentier des douaniers et les villas de standing'],
  'biot': ['les verreries d\'art soufflé et le vieux village', 'les ruelles pavées et les collines de Biot'],
  'mandelieu-la-napoule': ['le château de la Napoule et le port', 'le massif de l\'Estérel et ses roches rouges'],
  'eze': ['le jardin exotique et le nid d\'aigle d\'Eze', 'les ruelles médiévales escarpées surplombant la mer'],
  'beaulieu-sur-mer': ['la villa grecque Kérylos', 'les résidences Belle Époque et le casino'],
  'cagnes-sur-mer': ['le château Grimaldi du Haut-de-Cagnes', 'le domaine Renoir et les plages du Cros'],
  'saint-laurent-du-var': ['le port de plaisance azuréen', 'le vieux village provençal'],
  'le-cannet': ['la place Bellevue et le vieux Cannet', 'les collines dominant la baie de Cannes'],
  'villeneuve-loubet': ['Marina Baie des Anges et le château médiéval', 'les parcs naturels et les résidences senior'],
  'carros': ['le château de Carros dominant la vallée du Var', 'les collines du moyen-pays'],
  'valbonne': ['la place des Arcades et les pinèdes de Sophia', 'le village historique chalaisien'],
  'beausoleil': ['les escaliers monumentaux surplombant Monaco', 'le marché couvert Eiffel'],
  'mouans-sartoux': ['le château et les jardins du MIP', 'le centre-ville piétonnier fleuri']
};

function getLandmarks(slug) {
  if (LANDMARKS_DB[slug]) return LANDMARKS_DB[slug];
  const region = getMicroRegion(slug);
  const fallbacks = {
    'littoral-riviera': ['les ports de plaisance et promenades maritimes de la Riviera', 'les résidences arborées face à la mer Méditerranée'],
    'moyen-pays-collines': ['les ruelles pittoresques de village provençal', 'les collines fleuries et oliveraies azuréennes'],
    'arriere-pays-montagne': ['les vallées du Mercantour et de la Roya', 'les paysages escarpés des Alpes du Sud']
  };
  return fallbacks[region] || ['les paysages de la Riviera', 'les collines azuréennes'];
}

function getIntercommunalite(slug) {
  const INTERCOS = {
    'nice': 'Métropole Nice Côte d\'Azur', 'saint-laurent-du-var': 'Métropole Nice Côte d\'Azur',
    'cagnes-sur-mer': 'Métropole Nice Côte d\'Azur', 'la-trinite': 'Métropole Nice Côte d\'Azur',
    'la-gaude': 'Métropole Nice Côte d\'Azur', 'saint-andre-de-la-roche': 'Métropole Nice Côte d\'Azur',
    'villefranche-sur-mer': 'Métropole Nice Côte d\'Azur', 'tourrette-levens': 'Métropole Nice Côte d\'Azur',
    'cap-d-ail': 'Métropole Nice Côte d\'Azur', 'saint-jeannet': 'Métropole Nice Côte d\'Azur',
    'gattieres': 'Métropole Nice Côte d\'Azur', 'beaulieu-sur-mer': 'Métropole Nice Côte d\'Azur',
    'colomars': 'Métropole Nice Côte d\'Azur', 'aspremont': 'Métropole Nice Côte d\'Azur',
    'falicon': 'Métropole Nice Côte d\'Azur', 'eze': 'Métropole Nice Côte d\'Azur',
    'cannes': 'Communauté d\'agglomération Cannes Pays de Lérins',
    'le-cannet': 'Communauté d\'agglomération Cannes Pays de Lérins',
    'mandelieu-la-napoule': 'Communauté d\'agglomération Cannes Pays de Lérins',
    'mougins': 'Communauté d\'agglomération Cannes Pays de Lérins',
    'la-roquette-sur-siagne': 'Communauté d\'agglomération Cannes Pays de Lérins',
    'antibes': 'Communauté d\'agglomération Sophia Antipolis',
    'valbonne': 'Communauté d\'agglomération Sophia Antipolis',
    'biot': 'Communauté d\'agglomération Sophia Antipolis',
    'roquefort-les-pins': 'Communauté d\'agglomération Sophia Antipolis',
    'tourrettes-sur-loup': 'Communauté d\'agglomération Sophia Antipolis',
    'chateauneuf-grasse': 'Communauté d\'agglomération Sophia Antipolis',
    'saint-paul-de-vence': 'Communauté d\'agglomération Sophia Antipolis',
    'la-colle-sur-loup': 'Communauté d\'agglomération Sophia Antipolis',
    'le-rouret': 'Communauté d\'agglomération Sophia Antipolis',
    'opio': 'Communauté d\'agglomération Sophia Antipolis',
    'grasse': 'Communauté d\'agglomération du Pays de Grasse',
    'mouans-sartoux': 'Communauté d\'agglomération du Pays de Grasse',
    'peymeinade': 'Communauté d\'agglomération du Pays de Grasse',
    'pegomas': 'Communauté d\'agglomération du Pays de Grasse',
    'saint-cezaire-sur-siagne': 'Communauté d\'agglomération du Pays de Grasse',
    'saint-vallier-de-thiey': 'Communauté d\'agglomération du Pays de Grasse',
    'auribeau-sur-siagne': 'Communauté d\'agglomération du Pays de Grasse',
    'le-tignet': 'Communauté d\'agglomération du Pays de Grasse',
    'le-bar-sur-loup': 'Communauté d\'agglomération du Pays de Grasse',
    'menton': 'Communauté de la Riviera Française',
    'roquebrune-cap-martin': 'Communauté de la Riviera Française',
    'beausoleil': 'Communauté de la Riviera Française',
    'sospel': 'Communauté de la Riviera Française',
    'breil-sur-roya': 'Communauté de la Riviera Française',
    'la-turbie': 'Communauté de la Riviera Française'
  };
  return INTERCOS[slug] || 'Communauté de communes du Pays des Paillons';
}

const LANDMARKS_ANECDOTE = {
  'nice': 'Dans le quartier historique de Cimiez à Nice, réputé pour son calme et ses magnifiques villas Belle Époque prisées des seniors, l\'intégration esthétique d\'un monte-escalier courbe est cruciale pour respecter le cachet des boiseries et escaliers en marbre d\'origine.',
  'cannes': 'À Cannes, les résidences des collines de la Californie abritent souvent des retraités azuréens souhaitant préserver leur qualité de vie face à la baie; l\'installation d\'un monte-escalier extérieur y est courante pour accéder aux terrasses en restanques.',
  'antibes': 'Du côté du vieil Antibes, les maisons de pêcheurs aux escaliers particulièrement raides et étroits exigent des rails monorails escamotables ultra-compacts pour ne pas encombrer le passage commun des aidants.',
  'grasse': 'À Grasse, les bastides de parfumeurs à étages multiples construites à flanc de colline imposent l\'installation de monte-escaliers avec double rail robuste capables de franchir des hauteurs sous plafond importantes.',
  'menton': 'Menton, surnommée la cité des centenaires pour la longévité exceptionnelle de ses résidents, est pionnière dans l\'adaptation des logements, facilitant le maintien à domicile dans les appartements duplex de la vieille ville.',
  'mougins': 'Dans le village perché de Mougins, l\'architecture médiévale avec escaliers en pierre extérieurs ou intérieurs exige des installations sur mesure hautement sécurisées pour conserver l\'autonomie des résidents.',
  'vence': 'À Vence, près de la célèbre chapelle Matisse, le relief accidenté des habitations en colline rend indispensable l\'aménagement PMR pour permettre aux seniors d\'éviter le placement en maison de retraite ou EHPAD.',
  'saint-paul-de-vence': 'À Saint-Paul-de-Vence, village médiéval chargé d\'histoire artistique, l\'adaptation des maisons anciennes en pierre requiert des rails monte-escalier teintés sur mesure pour s\'intégrer discrètement aux intérieurs rustiques.'
};

function getAnecdote(slug) {
  if (LANDMARKS_ANECDOTE[slug]) return LANDMARKS_ANECDOTE[slug];
  return 'Le relief accidenté et les habitations typiques des Alpes-Maritimes exigent une étude technique rigoureuse à domicile, garantissant que le monte-escalier s\'insère discrètement dans l\'architecture locale sans altérer le charme de la propriété.';
}

function getStairliftCharacteristics(slug, region) {
  const chars = {
    'littoral-riviera': {
      typeEscalier: 'Droit ou courbe étroit, très compact',
      rail: 'Monorail en acier inoxydable traité marine anti-corrosion',
      option: 'Repose-pieds relevable automatiquement et siège pivotant motorisé',
      chargeUtile: '130 à 160 kg selon modèle'
    },
    'moyen-pays-collines': {
      typeEscalier: 'Tournant à angles complexes ou extérieur en restanques',
      rail: 'Double rail tubulaire cintré sur mesure par ordinateur',
      option: 'Siège pivotant automatique en sortie haute pour villas à étages',
      chargeUtile: '130 kg, disponible en version extra-large'
    },
    'arriere-pays-montagne': {
      typeEscalier: 'Droit escarpé ou tournant raide sur marches pierre/bois',
      rail: 'Double rail renforcé avec fixations au sol ultra-robustes',
      option: 'Rail coulissant escamotable pour éviter les obstacles de passage',
      chargeUtile: '140 à 160 kg, batterie haute capacité spécial grand froid'
    }
  };
  return chars[region] || chars['moyen-pays-collines'];
}

function generateFAQ(cName, cSlug) {
  const faqList = [
    {
      q: `Quel est le prix moyen d'un monte-escalier à ${cName} ?`,
      a: `Le tarif d'un monte-escalier à ${cName} varie selon la forme de l'escalier. Pour un modèle droit classique, comptez entre 2 800 € et 5 500 € TTC posé. Pour un modèle tournant ou courbe sur mesure, le budget se situe entre 6 000 € et 12 000 € TTC, avant déduction du crédit d'impôt et des aides locales.`
    },
    {
      q: `Quelles sont les aides financières disponibles à ${cName} (06) ?`,
      a: `Les seniors de ${cName} peuvent bénéficier de MaPrimeAdapt' (jusqu'à 70% de prise en charge par l'Anah), de l'APA (Allocation Personnalisée d'Autonomie) financée par le Département des Alpes-Maritimes, et d'un crédit d'impôt de 25% pour l'adaptation du logement. La TVA réduite à 5,5% s'applique également.`
    },
    {
      q: `Est-il possible d'installer un monte-escalier en extérieur à ${cName} ?`,
      a: `Oui, tout à fait. Les versions extérieures sont conçues avec un rail galvanisé, un moteur étanche à l'humidité (norme IPX5) et un siège traité anti-UV fourni avec sa housse de protection imperméable. Idéal pour accéder aux terrasses ou aux jardins en pente des collines azuréennes.`
    },
    {
      q: `Combien de temps dure l'installation d'un monte-escalier à ${cName} ?`,
      a: `Un monte-escalier droit s'installe très rapidement, en seulement 2 à 4 heures, sans gros travaux ni dégradation de vos murs. Pour un monte-escalier courbe sur mesure, l'ajustement du rail tubulaire et les tests de sécurité nécessitent généralement une demi-journée à une journée complète de travail.`
    },
    {
      q: `Comment fonctionne le service après-vente (SAV) dans les Alpes-Maritimes ?`,
      a: `Les installateurs agréés partenaires disposent d'équipes de techniciens basées localement près de Nice, Grasse et Cannes. En cas de panne, un dépannage rapide à ${cName} est assuré sous 24h à 48h, et l'assistance téléphonique est accessible 7j/7.`
    }
  ];

  return pickN(cSlug, 88, faqList, 4);
}

// Generate enriched communes data
const enriched = communes.map((c) => {
  const region = getMicroRegion(c.slug);
  const regionData = MICRO_REGIONS[region];
  const landmarks = getLandmarks(c.slug);
  const interco = getIntercommunalite(c.slug);
  const housing = regionData.housingType;
  const stairChars = getStairliftCharacteristics(c.slug, region);
  const localAnecdote = getAnecdote(c.slug);

  // Deterministic market data
  const baseInstallers = hash(c.slug, 1) % 6 + 4; // between 4 and 9 installers
  const baseDelay = hash(c.slug, 2) % 4 + 4; // between 4 and 7 days installation delay (droit)
  const baseSeniorPct = hash(c.slug, 3) % 9 + 26; // between 26% and 34% senior (+60) population
  const senior75Pop = Math.round(c.population * (hash(c.slug, 4) % 6 + 8) / 100); // 8-13% are +75 seniors

  // Deterministic local intro paragraph (spintax style resolved)
  const introTexts = [
    `Vous recherchez un monte-escalier à ${c.nom} (${c.codePostal}) dans les Alpes-Maritimes ? La sécurité des seniors et le maintien à domicile sont des enjeux majeurs sur la Riviera. À proximité de ${landmarks[0]}, les habitations caractérisées par des ${housing} nécessitent des solutions sur mesure. Les installateurs certifiés du 06 posent votre équipement entre 2 800€ et 12 000€ TTC, essai gratuit à domicile inclus.`,
    `Le département des Alpes-Maritimes compte plus de ${baseSeniorPct}% de seniors de plus de 60 ans. À ${c.nom}, adapter sa résidence principale (qu'il s'agisse de ${housing}) est devenu essentiel pour continuer à vivre chez soi sereinement. Près de ${landmarks[1]}, l'installation d'un monte-escalier électrique ergonomique redonne une totale liberté de mouvement en franchissant les marches de manière fluide.`,
    `Au sein de l'intercommunalité ${interco}, ${c.nom} accueille environ ${senior75Pop.toLocaleString('fr-FR')} habitants âgés de plus de 75 ans qui souhaitent conserver leur autonomie. Face au défi de l'accessibilité dans des logements de type ${housing}, l'installation d'un siège élévateur tournant ou droit sécurisé, conforme à la norme de sécurité NF EN 81-40, évite le placement en maison de retraite.`
  ];
  const introText = pick(c.slug, 77, introTexts);

  // Deterministic local advice
  const advices = [
    `Pour l'installation d'un monte-escalier à ${c.nom}, contactez le CCAS de votre commune ou la Maison de l'Autonomie (MDA) des Alpes-Maritimes à Nice. Ils vous guideront pour mobiliser l'APA (Allocation Personnalisée d'Autonomie) départementale afin de réduire votre reste à charge.`,
    `Bénéficiez du nouveau dispositif national MaPrimeAdapt' 2026 à ${c.nom}. Cette aide, gérée par l'Anah, finance jusqu'à 50% ou 70% des travaux d'adaptation du logement pour les seniors à revenus modestes ou très modestes.`,
    `Avant de valider votre devis monte-escalier à ${c.nom}, exigez un déplacement gratuit d'un technicien conseil à votre domicile pour réaliser une prise de cotes 3D précise de votre escalier et obtenir une simulation réaliste.`,
    `Saviez-vous que vous bénéficiez d'une TVA ultra-réduite à 5,5% sur la fourniture et la pose de votre monte-escalier à ${c.nom} ? Les travaux d'accessibilité PMR bénéficient également d'un crédit d'impôt de 25% sur la part restante.`
  ];
  const conseilLocal = pick(c.slug, 99, advices);

  return {
    ...c,
    intercommunalite: interco,
    introText,
    conseilLocal,
    anecdocte: localAnecdote,
    faq: generateFAQ(c.nom, c.slug),
    marketData: {
      installateursAgrees: baseInstallers,
      delaiMoyenJours: baseDelay,
      seniorPercentage: baseSeniorPct,
      population75Plus: senior75Pop
    },
    microRegion: region,
    microRegionLabel: regionData.label,
    housingType: housing,
    accessibilityChallenge: regionData.accessibilityChallenge,
    stairliftCharacteristics: stairChars
  };
});

writeFileSync(communesPath, JSON.stringify(enriched, null, 2));
console.log(`Successfully generated and enriched ${enriched.length} communes in ${communesPath}`);
