// The recipe library, kept in the app (works offline). Ingredients are [product id, grams]; cost, nutrition,
// allergens and diets are worked out from products.js, so they always match the shopping list.
// R(id, name, emoji, meals, minutes, servings, tools needed, ingredients, steps, extra tags)
import { RECIPES2 } from "./recipes2.js";
const R = (id, name, _old, meals, min, serves, tools, ing, steps, tags = []) => ({ id, name, meals, min, serves, tools, ing, steps, tags });

// kitchen tools: [id, name]
export const TOOLS = [["stove", "Stove"], ["oven", "Oven"], ["microwave", "Microwave"], ["airfryer", "Air fryer"], ["toaster", "Toaster"], ["blender", "Blender"], ["paninipress", "Panini press"],
  ["crockpot", "Slow cooker"], ["instantpot", "Instant Pot"], ["ricecooker", "Rice cooker"], ["grill", "Grill"], ["foodprocessor", "Food processor"], ["mixer", "Stand mixer"], ["waffle", "Waffle maker"], ["kettle", "Electric kettle"]];

const BASE = [
  // Breakfast
  R("overnightoats", "Overnight oats with berries", "🥣", ["breakfast"], 5, 1, [], [["oats", 45], ["milk", 120], ["greekyogurt", 60], ["blueberry", 50], ["honey", 10], ["chiaseeds", 10]],
    ["Stir oats, milk, yogurt, chia and honey in a jar.", "Top with blueberries, cover and refrigerate overnight.", "Eat cold or warm for 1 minute in the microwave."], ["mealprep", "nocook"]),
  R("scrambledeggs", "Spinach & cheddar scramble", "🍳", ["breakfast"], 10, 1, ["stove"], [["eggs", 150], ["spinach", 30], ["cheddar", 20], ["butter", 7], ["bread", 40]],
    ["Melt butter in a nonstick pan on medium-low.", "Wilt spinach, then add whisked eggs and stir slowly.", "Fold in cheddar off the heat; serve with toast."], ["quick"]),
  R("avotoast", "Avocado toast with egg", "🥑", ["breakfast", "lunch"], 10, 1, ["toaster", "stove"], [["bread", 80], ["avocado", 85], ["eggs", 50], ["lemon", 10]],
    ["Toast the bread.", "Mash avocado with lemon, salt and pepper.", "Fry or poach the egg and set it on top."], ["quick"]),
  R("yogurtparfait", "Greek yogurt parfait", "🍨", ["breakfast", "snack"], 3, 1, [], [["greekyogurt", 200], ["granola", 30], ["strawberry", 70], ["honey", 8]],
    ["Layer yogurt, granola and sliced strawberries.", "Drizzle with honey."], ["quick", "nocook"]),
  R("proteinsmoothie", "Berry protein smoothie", "🥤", ["breakfast", "snack"], 5, 1, ["blender"], [["frozenberries", 120], ["banana", 100], ["milk", 240], ["proteinpowder", 30], ["peanutbutter", 16]],
    ["Blend everything until smooth.", "Add ice or water to thin."], ["quick"]),
  R("bananapancakes", "Banana oat pancakes", "🥞", ["breakfast"], 15, 2, ["blender", "stove"], [["oats", 80], ["banana", 120], ["eggs", 100], ["milk", 120], ["maple", 30], ["butter", 10]],
    ["Blend oats, banana, eggs and milk into a batter.", "Cook ¼-cup pancakes in buttered pan, 2 min a side.", "Serve with maple syrup."]),
  R("breakfastburrito", "Freezer breakfast burritos", "🌯", ["breakfast"], 25, 4, ["stove"], [["eggs", 400], ["potato", 300], ["cheddar", 100], ["salsa", 120], ["tortilla", 180], ["vegoil", 15]],
    ["Dice and pan-fry the potatoes in oil until crisp.", "Scramble the eggs; mix in potatoes and cheese.", "Fill tortillas, add salsa, roll and wrap in foil.", "Freeze; reheat 2 min in the microwave."], ["mealprep"]),
  R("bageleggs", "Bagel egg sandwich", "🥯", ["breakfast"], 8, 1, ["toaster", "microwave"], [["bagel", 95], ["eggs", 50], ["cheddar", 20], ["turkeydeli", 40]],
    ["Toast the bagel.", "Microwave a beaten egg in a mug for 60–75 s.", "Stack egg, cheese and turkey in the bagel."], ["quick"]),
  // Lunch
  R("chickpeasalad", "Mediterranean chickpea salad", "🥗", ["lunch"], 10, 2, [], [["chickpeas", 425], ["cucumber", 150], ["tomato", 150], ["lemon", 40], ["oliveoil", 15], ["hummus", 60]],
    ["Rinse chickpeas; chop cucumber and tomato.", "Toss with lemon juice, olive oil, salt and pepper.", "Serve with a scoop of hummus."], ["nocook", "mealprep"]),
  R("turkeywrap", "Turkey hummus wrap", "🌯", ["lunch"], 5, 1, [], [["tortilla", 60], ["turkeydeli", 85], ["hummus", 40], ["spinach", 20], ["bellpepper", 50]],
    ["Spread hummus on the tortilla.", "Layer turkey, spinach and sliced pepper; roll tight."], ["quick", "nocook"]),
  R("tunamelt", "Tuna melt panini", "🥪", ["lunch"], 10, 2, ["paninipress"], [["tuna", 284], ["bread", 160], ["cheddar", 60], ["greekyogurt", 40], ["lemon", 10]],
    ["Mix tuna with yogurt, lemon, salt and pepper.", "Build sandwiches with cheddar.", "Press 4–5 min until golden."], ["quick"]),
  R("quesadilla", "Black bean quesadillas", "🫓", ["lunch", "dinner"], 12, 2, ["stove"], [["tortilla", 180], ["blackbeans", 200], ["mozzarella", 80], ["salsa", 80], ["bellpepper", 80]],
    ["Mash half the beans; mix with the rest and chopped pepper.", "Fill tortillas with beans and cheese.", "Cook 2–3 min a side; serve with salsa."], ["quick"]),
  R("lentilsoup", "Red lentil soup", "🍲", ["lunch", "dinner"], 35, 4, ["stove"], [["lentils", 300], ["onion", 150], ["carrot", 150], ["garlic", 10], ["crushedtomato", 400], ["vegbroth", 946], ["oliveoil", 15]],
    ["Soften onion, carrot and garlic in oil.", "Add lentils, tomatoes and broth.", "Simmer 25 min; season and blend partly if you like."], ["mealprep"]),
  R("eggfriedrice", "Egg fried rice", "🍚", ["lunch", "dinner"], 15, 2, ["stove"], [["rice", 150], ["eggs", 100], ["frozenpeas", 100], ["carrot", 60], ["greenonion", 30], ["soysauce", 20], ["vegoil", 15]],
    ["Cook rice ahead (cold rice works best).", "Scramble eggs in oil; set aside.", "Fry rice, peas and carrot hot; add soy, eggs and green onion."], ["quick"]),
  R("caprese", "Caprese pasta salad", "🍝", ["lunch"], 15, 3, ["stove"], [["penne", 225], ["tomato", 200], ["mozzarella", 100], ["oliveoil", 20], ["spinach", 40]],
    ["Boil pasta; cool under cold water.", "Toss with tomatoes, mozzarella, spinach and oil."], ["mealprep"]),
  // Dinner
  R("sheetpanchicken", "Sheet-pan chicken & veggies", "🍗", ["dinner"], 35, 4, ["oven"], [["chickenbreast", 680], ["broccoli", 400], ["sweetpotato", 450], ["oliveoil", 30], ["garlic", 10]],
    ["Heat oven to 425°F.", "Toss chicken chunks, broccoli and sweet potato with oil, garlic, salt and pepper.", "Roast 25 min, turning once."], ["mealprep"]),
  R("airfryersalmon", "Air-fryer salmon & rice", "🐟", ["dinner"], 15, 2, ["airfryer", "ricecooker"], [["salmon", 340], ["rice", 150], ["lemon", 40], ["soysauce", 15], ["honey", 15], ["broccoli", 200]],
    ["Start the rice.", "Brush salmon with soy and honey.", "Air fry at 400°F for 8–10 min; steam broccoli alongside."], ["quick"]),
  R("tacos", "Ground beef tacos", "🌮", ["dinner"], 20, 4, ["stove"], [["groundbeef", 454], ["chilipowder", 12], ["corntortilla", 280], ["lettuce", 100], ["tomato", 120], ["cheddar", 80], ["sourcream", 60]],
    ["Brown beef; add seasoning and a splash of water.", "Warm tortillas.", "Fill with beef, lettuce, tomato, cheese and sour cream."]),
  R("turkeychili", "Slow-cooker turkey chili", "🌶️", ["dinner"], 20, 6, ["crockpot"], [["groundturkey", 454], ["blackbeans", 425], ["crushedtomato", 794], ["onion", 150], ["bellpepper", 160], ["chilipowder", 12], ["corn", 150]],
    ["Brown turkey (optional).", "Add everything to the slow cooker.", "Cook 6 h on low or 3 h on high."], ["mealprep"]),
  R("spaghetti", "Spaghetti with meat sauce", "🍝", ["dinner"], 25, 4, ["stove"], [["pasta", 454], ["groundbeef", 454], ["marinara", 680], ["onion", 100], ["garlic", 10], ["parmesan", 30]],
    ["Boil spaghetti.", "Brown beef with onion and garlic; add marinara and simmer 10 min.", "Toss and top with parmesan."]),
  R("stirfry", "Tofu veggie stir-fry", "🥢", ["dinner"], 20, 3, ["stove", "ricecooker"], [["tofu", 397], ["broccoli", 250], ["bellpepper", 160], ["soysauce", 30], ["ginger", 10], ["garlic", 10], ["rice", 180], ["vegoil", 20]],
    ["Cook rice.", "Crisp cubed tofu in oil; set aside.", "Stir-fry veggies with ginger and garlic; add tofu and soy."]),
  R("curry", "Coconut chickpea curry", "🍛", ["dinner"], 25, 4, ["stove"], [["chickpeas", 850], ["coconutmilk", 400], ["currypowder", 12], ["ginger", 10], ["spinach", 140], ["onion", 150], ["rice", 240]],
    ["Cook rice.", "Soften onion; stir in curry paste.", "Add chickpeas and coconut milk; simmer 10 min; wilt in spinach."], ["mealprep"]),
  R("shrimptacos", "Garlic-lime shrimp tacos", "🍤", ["dinner"], 15, 3, ["stove"], [["shrimp", 454], ["corntortilla", 210], ["lime", 70], ["garlic", 10], ["avocado", 170], ["cilantro", 20], ["lettuce", 80]],
    ["Sauté shrimp with garlic, 2–3 min.", "Squeeze lime over.", "Serve in tortillas with avocado, lettuce and cilantro."], ["quick"]),
  R("burgerbowl", "Burger bowls", "🍔", ["dinner"], 20, 2, ["stove"], [["groundbeef", 340], ["lettuce", 150], ["tomato", 120], ["cheddar", 50], ["frozenfries", 250], ["cucumber", 100]],
    ["Bake or air fry the fries.", "Brown the beef in small patties.", "Pile on lettuce with tomato, cucumber and cheese."]),
  R("porkchops", "Honey-garlic pork chops", "🍖", ["dinner"], 25, 3, ["stove", "oven"], [["porkchop", 680], ["honey", 40], ["garlic", 10], ["soysauce", 20], ["potato", 450], ["butter", 15]],
    ["Roast potato wedges at 425°F for 25 min.", "Sear chops 4 min a side.", "Glaze with honey, garlic and soy for the last minute."]),
  R("instantpotchicken", "Instant Pot chicken & rice", "🍲", ["dinner"], 30, 4, ["instantpot"], [["chickenthigh", 680], ["rice", 300], ["broth", 600], ["onion", 100], ["frozenveg", 300], ["garlic", 10]],
    ["Sauté onion and garlic on Sauté mode.", "Add rice, broth, chicken and veggies.", "Pressure cook 10 min; natural release 10 min."], ["mealprep"]),
  R("steaksalad", "Grilled steak salad", "🥩", ["dinner"], 20, 2, ["grill"], [["steak", 340], ["lettuce", 200], ["tomato", 120], ["cucumber", 120], ["oliveoil", 20], ["lemon", 30]],
    ["Grill steak 4–5 min a side; rest 5 min.", "Slice over the salad; dress with oil and lemon."], ["keto"]),
  R("pizzanight", "Loaded frozen pizza night", "🍕", ["dinner"], 20, 3, ["oven"], [["frozenpizza", 450], ["bellpepper", 80], ["mushroom", 100], ["spinach", 40]],
    ["Top the pizza with extra veggies.", "Bake per the box, about 15 min."], ["quick"]),
  R("stuffedpeppers", "Turkey stuffed peppers", "🫑", ["dinner"], 40, 4, ["oven", "stove"], [["bellpepper", 640], ["groundturkey", 454], ["rice", 100], ["marinara", 340], ["mozzarella", 100]],
    ["Cook rice; brown the turkey.", "Mix with marinara; fill halved peppers.", "Top with cheese; bake at 375°F for 25 min."], ["mealprep"]),
  R("microwavepotato", "Loaded microwave baked potato", "🥔", ["lunch", "dinner"], 10, 1, ["microwave"], [["potato", 300], ["cheddar", 30], ["sourcream", 30], ["greenonion", 10], ["blackbeans", 80]],
    ["Prick the potato; microwave 8–10 min, turning once.", "Split and fill with beans, cheese, sour cream and green onion."], ["quick"]),
  // Snacks
  R("applepb", "Apple slices & peanut butter", "🍎", ["snack"], 3, 1, [], [["apple", 180], ["peanutbutter", 32]], ["Slice the apple; dip in peanut butter."], ["quick", "nocook"]),
  R("hummusveg", "Hummus & veggie box", "🥕", ["snack"], 5, 1, [], [["hummus", 60], ["carrot", 80], ["cucumber", 80], ["bellpepper", 60]], ["Cut veggies into sticks; serve with hummus."], ["quick", "nocook", "mealprep"]),
  R("cottagebowl", "Cottage cheese berry bowl", "🫐", ["snack", "breakfast"], 3, 1, [], [["cottagecheese", 200], ["blueberry", 60], ["almonds", 15]], ["Top cottage cheese with berries and almonds."], ["quick", "nocook"]),
  R("airfryerchickpeas", "Crispy air-fryer chickpeas", "🫘", ["snack"], 20, 2, ["airfryer"], [["chickpeas", 425], ["oliveoil", 10]], ["Pat chickpeas dry; toss with oil and salt.", "Air fry at 390°F for 15 min, shaking twice."], ["mealprep"]),
  R("energybites", "No-bake energy bites", "🍪", ["snack"], 15, 6, [], [["oats", 120], ["peanutbutter", 120], ["honey", 60], ["darkchoc", 40], ["chiaseeds", 15]], ["Mix everything; chill 15 min.", "Roll into 18 balls; keep in the fridge."], ["mealprep", "nocook"])
];

export const RECIPES = BASE.concat(RECIPES2);
export const recipeById = (id) => RECIPES.find((r) => r.id === id);
