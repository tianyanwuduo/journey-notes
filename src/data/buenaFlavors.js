import { KELLY_SOUP } from './shariaFlavors.js';

const flavor = (id, captionKey) => Object.freeze({ id: `flavor-${id}`, captionKey });

// The inn serves the same village stew in eleven small variations across the journey.
export const BUENA_FLAVORS = Object.freeze([
  flavor('root-vegetables', 'stewRootVegetables'),
  flavor('smoked-herbs', 'stewSmokedHerbs'),
  flavor('winter-beans', 'stewWinterBeans'),
  flavor('sweet-carrot', 'stewSweetCarrot'),
  flavor('wild-onion', 'stewWildOnion'),
  flavor('barley-broth', 'stewBarleyBroth'),
  flavor('forest-mushroom', 'stewForestMushroom'),
  flavor('river-salt', 'stewRiverSalt'),
  flavor('sun-dried-tomato', 'stewSunDriedTomato'),
  flavor('meadow-milk', 'stewMeadowMilk'),
  flavor('traveler-finish', 'stewTravelerFinish'),
]);

// The published collection spans stations; only the village menu rotates.
export const FLAVOR_IDS = Object.freeze([...BUENA_FLAVORS.map(({ id }) => id), KELLY_SOUP.id]);
export const FLAVOR_TOTAL = FLAVOR_IDS.length;
