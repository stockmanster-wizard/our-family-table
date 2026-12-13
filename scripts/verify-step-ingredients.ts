import fs from 'node:fs';
import path from 'node:path';
import { parseMarkdownDocument } from '../server/markdownParser';
import { isCookableRecipe } from '../src/types/cookbook';
import { buildIngredientStepMap, getStepIngredientsForRecipe } from '../src/utils/stepHelper';

const VAULT_RECIPES_DIR = '/Users/davidstockman/Documents/Synced/Cookbook/Recipes';

// Forbidden false-positive assertions from the Young Adult Novice Cook Audit
const FORBIDDEN_STEP_MATCHES: Array<{
  recipeTitle: string;
  stepNumber: number;
  forbiddenKey: string;
  reason: string;
}> = [
  { recipeTitle: 'Aunt Patty’s Coffee Cake', stepNumber: 1, forbiddenKey: '1:0', reason: 'Pan-greasing flour must not match [Cake] 2 cups flour' },
  { recipeTitle: 'Aunt Patty’s Coffee Cake', stepNumber: 1, forbiddenKey: '1:4', reason: 'Pan-greasing butter must not match [Cake] 8 tbsp butter' },
  { recipeTitle: 'Aunt Patty’s Coffee Cake', stepNumber: 1, forbiddenKey: '1:5', reason: 'Filling sugar must not match [Cake] 1 cup sugar' },
  { recipeTitle: 'Aunt Patty’s Coffee Cake', stepNumber: 2, forbiddenKey: '0:2', reason: 'Baking powder must not match [Filling] cocoa powder' },
  { recipeTitle: 'Aunt Patty’s Coffee Cake', stepNumber: 3, forbiddenKey: '0:0', reason: 'Cake batter sugar must not match [Filling] 2 tbsp sugar' },
  { recipeTitle: 'Baked Oatmeal', stepNumber: 1, forbiddenKey: '0:3', reason: 'Baking dish/sheet must not match baking powder' },
  { recipeTitle: 'Baked Oatmeal', stepNumber: 3, forbiddenKey: '0:13', reason: 'Optional toppings must not match wet ingredients step' },
  { recipeTitle: 'Baked Oatmeal', stepNumber: 4, forbiddenKey: '0:3', reason: 'Baking dish must not match baking powder' },
  { recipeTitle: 'Basic Chili', stepNumber: 1, forbiddenKey: '0:8', reason: '"Brown the beef" must not match brown sugar' },
  { recipeTitle: 'Basic Chili', stepNumber: 4, forbiddenKey: '1:0', reason: '"chili sauce" must not re-match raw ancho chilis' },
  { recipeTitle: 'Basic Chili', stepNumber: 4, forbiddenKey: '1:1', reason: '"chili sauce" must not re-match raw serrano chili' },
  { recipeTitle: 'Beef Bourguignjang (Spicy Beef Stew)', stepNumber: 2, forbiddenKey: '0:10', reason: '"Sear Beef" must not match beef stock' },
  { recipeTitle: 'Beef Bourguignjang (Spicy Beef Stew)', stepNumber: 2, forbiddenKey: '0:14', reason: 'Chopped onions must not match frozen pearl onions' },
  { recipeTitle: 'Beef Bourguignjang (Spicy Beef Stew)', stepNumber: 4, forbiddenKey: '0:0', reason: '"beef stock" must not match 3 lbs beef chuck' },
  { recipeTitle: 'Beef Bourguignjang (Spicy Beef Stew)', stepNumber: 4, forbiddenKey: '0:4', reason: 'Pearl onions step must not match Step 2 chopped onion' },
  { recipeTitle: 'Beef Bourguignjang (Spicy Beef Stew)', stepNumber: 5, forbiddenKey: '0:11', reason: '"remove bay leaf" must not match 1 bay leaf' },
  { recipeTitle: 'Breakfast Burritos', stepNumber: 5, forbiddenKey: '0:0', reason: '"easy breakfasts" must not match breakfast sage sausage' },
  { recipeTitle: 'Breakfast Burritos', stepNumber: 5, forbiddenKey: '0:1', reason: '"wrap each burrito" must not match flour tortillas' },
  { recipeTitle: 'Butter Chicken', stepNumber: 2, forbiddenKey: '0:5', reason: 'Toasting cumin seeds must not match [Marinade] ground cumin' },
  { recipeTitle: 'Butter Chicken', stepNumber: 2, forbiddenKey: '1:6', reason: 'Toasting cumin seeds must not match [Sauce] ground cumin' },
  { recipeTitle: 'Butter Chicken', stepNumber: 3, forbiddenKey: '1:1', reason: '"remove onions" must not match 1 large onion' },
  { recipeTitle: 'Butter Chicken', stepNumber: 4, forbiddenKey: '1:3', reason: 'Ground cumin must not re-match cumin seeds' },
  { recipeTitle: "Cedar's Chai", stepNumber: 2, forbiddenKey: '0:6', reason: '"before you add milk" must not match 4 cups milk' },
  { recipeTitle: 'Chicken Parmesan', stepNumber: 1, forbiddenKey: '0:8', reason: '"red pepper flakes" must not match black pepper' },
  { recipeTitle: 'Chicken Parmesan', stepNumber: 3, forbiddenKey: '0:2', reason: '"salt and pepper" must not match red pepper flakes' },
  { recipeTitle: 'Creamy Tuscan Chicken Pasta', stepNumber: 1, forbiddenKey: '0:8', reason: '"olive oil" must not match "sun-dried tomatoes in oil"' },
  { recipeTitle: 'Easy Sausage Hashbrown Breakfast Casserole', stepNumber: 6, forbiddenKey: '0:3', reason: '"until the eggs are completely set" must not match 6 eggs' },
  { recipeTitle: 'Fried Egg', stepNumber: 1, forbiddenKey: '0:0', reason: '"applies to scrambled eggs too" must not match eggs in Step 1' },
  { recipeTitle: "Grandma Bev's Caramels", stepNumber: 2, forbiddenKey: '0:1', reason: '"cream mixture" must not match cream of tartar' },
  { recipeTitle: "Grandma Bev's Caramels", stepNumber: 3, forbiddenKey: '0:1', reason: '"cream" must not match cream of tartar' },
  { recipeTitle: "Grandma Jody's Enchiladas", stepNumber: 3, forbiddenKey: '1:0', reason: '"chicken filling" must not match cream of chicken soup' },
  { recipeTitle: "Grandma Jody's Enchiladas", stepNumber: 4, forbiddenKey: '0:6', reason: 'Topping step must not re-match [Filling] 1.5 cups cheese' },
  { recipeTitle: "Italian Grandma's Lentil Soup", stepNumber: 3, forbiddenKey: '0:1', reason: '"removing the bay leaves" must not match bay leaves' },
  { recipeTitle: 'Meatballs and Tomato Sauce', stepNumber: 1, forbiddenKey: '0:13', reason: 'Serving cheese must not match in Step 1 meatball mix' },
  { recipeTitle: 'Meatballs and Tomato Sauce', stepNumber: 4, forbiddenKey: '0:7', reason: 'Non-divided meatball Pecorino must not re-match serving step when dedicated serving cheese exists' },
  { recipeTitle: 'Red Bliss Mashers', stepNumber: 2, forbiddenKey: '0:5', reason: '"heavy cream" must not match sour cream' },
  { recipeTitle: 'Red Wine Beef Stew with Drop Dumplings', stepNumber: 1, forbiddenKey: '0:6', reason: '"Brown the beef" must not match beef stock' },
  { recipeTitle: 'Red Wine Beef Stew with Drop Dumplings', stepNumber: 1, forbiddenKey: '1:2', reason: 'Dumpling salt must not bleed into Stew Step 1' },
  { recipeTitle: 'Red Wine Beef Stew with Drop Dumplings', stepNumber: 2, forbiddenKey: '0:7', reason: '"red wine" must not match red potatoes' },
  { recipeTitle: 'Red Wine Beef Stew with Drop Dumplings', stepNumber: 2, forbiddenKey: '0:12', reason: 'Step 2 onions/garlic must not match Step 3 spice sachet' },
  { recipeTitle: 'Red Wine Beef Stew with Drop Dumplings', stepNumber: 4, forbiddenKey: '1:2', reason: 'Dumpling salt must not bleed into Stew Step 4' },
  { recipeTitle: 'Red Wine Beef Stew with Drop Dumplings', stepNumber: 4, forbiddenKey: '1:3', reason: 'Dumpling cold butter must not bleed into Stew Step 4' },
  { recipeTitle: 'Red Wine Beef Stew with Drop Dumplings', stepNumber: 5, forbiddenKey: '0:10', reason: 'Mushroom-sautéing stew butter must not re-match Dumpling cold butter in Step 5' },
  { recipeTitle: 'Red Wine Beef Stew with Drop Dumplings', stepNumber: 5, forbiddenKey: '0:12', reason: '"Remove and discard the spice sachet" must not match spice sachet' },
  { recipeTitle: 'Rice Pudding', stepNumber: 1, forbiddenKey: '0:3', reason: 'Skip-step parenthetical must not match 4 cups whole milk in Step 1' },
];

function verifyAllRecipes() {
  const files = fs.readdirSync(VAULT_RECIPES_DIR).filter((f) => f.endsWith('.md')).sort();
  let cookableCount = 0;
  let totalIngredients = 0;
  let totalSubQuantities = 0;
  const orphaned: string[] = [];
  const falsePositiveFailures: string[] = [];

  for (const file of files) {
    const raw = fs.readFileSync(path.join(VAULT_RECIPES_DIR, file), 'utf8');
    const doc = parseMarkdownDocument(raw, file, 'Recipes', new Set(), '');
    if (!isCookableRecipe(doc)) continue;
    cookableCount++;

    const stepMatches = getStepIngredientsForRecipe(doc, 1);
    const stepMap = buildIngredientStepMap(stepMatches, doc.instructions);

    for (const s of stepMatches) {
      for (const m of s) {
        if (m.subQuantityLabel) totalSubQuantities++;
      }
    }

    doc.ingredients.forEach((group, gIdx) => {
      group.items.forEach((item, iIdx) => {
        totalIngredients++;
        const key = `${gIdx}:${iIdx}`;
        if (!stepMap[key] || stepMap[key].length === 0) {
          orphaned.push(`[${doc.title}] ${key} -> "${item}"`);
        }
      });
    });

    for (const check of FORBIDDEN_STEP_MATCHES.filter((c) => c.recipeTitle === doc.title)) {
      const stepList = stepMatches[check.stepNumber - 1] ?? [];
      if (stepList.some((m) => m.key === check.forbiddenKey)) {
        falsePositiveFailures.push(
          `[${doc.title} Step ${check.stepNumber}] Forbidden match ${check.forbiddenKey}: ${check.reason}`,
        );
      }
    }
  }

  console.log(`Audited ${totalIngredients} ingredients across ${cookableCount} cookable recipes.`);
  console.log(`Orphaned ingredients: ${orphaned.length}`);
  console.log(`Forbidden false-positive matches: ${falsePositiveFailures.length} (checked ${FORBIDDEN_STEP_MATCHES.length} rules)`);
  console.log(`Divided sub-quantity badges extracted: ${totalSubQuantities}`);

  if (orphaned.length > 0 || falsePositiveFailures.length > 0) {
    if (orphaned.length > 0) console.error('ORPHANED:\n' + orphaned.join('\n'));
    if (falsePositiveFailures.length > 0) console.error('FALSE POSITIVES:\n' + falsePositiveFailures.join('\n'));
    process.exit(1);
  }
}

verifyAllRecipes();
