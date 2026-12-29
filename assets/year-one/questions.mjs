import {addGeographyQuestions,geographySkills} from './geography.mjs';
import {highFrequencyWords} from './high-frequency-words.mjs';
import {addRoboticsQuestions,roboticsActivities} from './robotics.mjs';

export const subjects = {
  maths: ['Maths', '🔢'], english: ['English', '📚'], science: ['Science', '🔍'],
  computing: ['Computing', '🤖'], french: ['French', '💬'], history: ['History', '📸'],
  geography: ['Geography', '🌍'], robotics: ['Robotics', '⚙️'],
};

export const skills = {
  maths: {
    names: 'Number names to 50', place: 'Tens and ones', parity: 'Odd and even', order: 'Ordering numbers',
    sequence: 'Number sequences', line: 'Number line',
    counting: 'Counting shapes and recording the total', compare: 'Comparing numbers and signs',
    doubles: 'Doubling numbers', halving: 'Halving and equal sharing', bonds: 'Number bonds',
    calculation: 'Written addition and subtraction', patterns: 'Repeating shape patterns',
    'line-shapes': 'Shapes on a number line', money: 'Money word problems',
    problems: 'Word problems', shapes: '2D and 3D shapes', fractions: 'Whole, halves and quarters',
    symmetry: 'Symmetry', time: 'Days, months and duration', length: 'Comparing length',
  },
  english: {
    reading: 'Reading comprehension', writing: 'Sentence writing', spelling: 'Spelling recognition',
    'high-frequency': 'High-frequency spelling',
    grammar: 'Nouns, verbs and adjectives', articles: 'Articles', punctuation: 'Punctuation',
    sentences: 'Statements and questions', alphabet: 'Alphabetical order', plurals: 'Plurals',
    compound: 'Compound words', syllables: 'Syllables',
  },
  science: {body: 'Body parts', senses: 'Five senses', sound: 'Sound and hearing'},
  computing: {
    parts: 'Computer parts', uses: 'What computers do', algorithms: 'Algorithms',
    grid: 'Directional programming', mouse: 'Mouse and Paint practical',
  },
  french: {
    greeting: 'Greetings', alphabet: 'French alphabet', numbers: 'Numbers to ten',
    introduction: 'Name and age', vocabulary: 'Family and animals', oral: 'French oral',
  },
  history: {family: 'Self and family', timeline: 'My timeline', photos: 'Clues in photos'},
  geography: geographySkills,
  robotics: {
    walking: 'Walking Robot', fan: 'Mini Electric Fan', carousel: 'Electric Merry-Go-Round',
    notes: 'Project history and SDGs',
  },
};

const bank = {};
function add(subject, skill, question, id) {
  const key = subject + ':' + skill;
  const group = bank[key] ||= [];
  group.push({...question, id: key + ':' + id, subject, skill});
}
function choices(subject, skill, rows, passage, group = '') {
  rows.forEach(([prompt, answer, ...distractors], i) =>
    add(subject, skill, {type: 'choice', prompt, answer, options: [answer, ...distractors], passage}, 'choice-' + group + i));
}
function entry(subject, skill, rows) {
  rows.forEach(([prompt, answer, mode], i) =>
    add(subject, skill, {type: 'entry', prompt, answer, mode}, 'entry-' + i));
}
function manual(subject, skill, prompt, rubric, type = 'observe', id = 'manual') {
  add(subject, skill, {type, prompt, rubric}, id);
}

for (const [word,sentence,spokenWord = word] of highFrequencyWords) {
  add('english','high-frequency',{
    type:'entry',mode:'text',answer:word,
    prompt:spokenWord === word ? 'Spell the word you hear.' : 'Type the short form of the title you hear.',
    dictation:spokenWord + '. ' + sentence + ' ' + spokenWord + '.',
  },word.toLowerCase().replace('’',''));
}

const smallNumberWords = ['zero','one','two','three','four','five','six','seven','eight','nine','ten',
  'eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen'];
for (let n = 0; n <= 50; n++) {
  const tens = ['', '', 'twenty','thirty','forty','fifty'];
  const word = n < 20 ? smallNumberWords[n] : tens[Math.floor(n / 10)] + (n % 10 ? '-' + smallNumberWords[n % 10] : '');
  const askWord = n % 4 >= 2;
  add('maths','names', {type:'entry', mode:askWord ? 'text' : 'numeric',
    variant:askWord ? 'word' : 'figure', prompt:askWord ? 'Write ' + n + ' in words.' : 'Write ' + word + ' in figures.',
    answer:askWord ? word : String(n)}, n);
  add('maths','parity', {type:'choice', prompt:'Is ' + n + ' odd or even?',
    answer:n % 2 ? 'Odd' : 'Even', variant:n % 2 ? 'odd' : 'even', options:['Odd','Even']}, n);
}
for (let n = 10; n <= 50; n++) {
  for (const [variant,digit] of [['tens',Math.floor(n/10)],['ones',n%10]]) {
    add('maths','place',{type:'entry',mode:'numeric',variant,prompt:'How many ' + variant + ' are in ' + n + '?',
      answer:String(digit)},variant + '-' + n);
  }
}
for (let n = 0; n <= 39; n++) {
  const seq = [n,n+1,n+2,n+3];
  const gap = n % 3 + 1;
  const answer = String(seq[gap]);
  seq[gap] = '___';
  add('maths','sequence',{type:'entry',mode:'numeric',prompt:'Fill in the missing number.\n' + seq.join(',  '),
    variant:'up',step:1,askStep:false,answer},'forward-one-' + n);
  const values = [n, n+4, n+9];
  const first = values.join(', ');
  const last = [...values].reverse().join(', ');
  add('maths','order',{type:'choice', prompt:'Put ' + values[1] + ', ' + values[2] + ' and ' + n +
    ' in order, ' + (n % 2 ? 'biggest' : 'smallest') + ' first.',
    answer:n % 2 ? last : first, variant:n % 2 ? 'descending' : 'ascending', options:[first,last,[n,values[2],values[1]].join(', '),[values[1],n,values[2]].join(', ')]},n);
}
for (const [symbol, direction] of [['+',1],['−',-1]]) {
  for (let start = 1; start <= 9; start++) {
    for (let jump = 1; jump <= (direction === 1 ? 10 - start : start); jump++) {
      add('maths','line',{type:'line', prompt:'Use the number line to solve ' + start + ' ' + symbol + ' ' + jump + '.',
        answer:String(start + direction * jump), start, variant:symbol}, symbol + start + '-' + jump);
    }
  }
}
const shapeNames = {circle:'Circle',square:'Square',triangle:'Triangle',diamond:'Diamond',heart:'Heart'};
const workbookShapes = Object.keys(shapeNames);

for (let i = 0; i < 12; i++) {
  const count = i + 3;
  const shape = workbookShapes[i % workbookShapes.length];
  const symbols = Array.from({length:count},() => shape);
  add('maths','counting',{type:'entry',mode:i % 2 ? 'numeric' : 'text',
    prompt:i % 2 ? 'Count the shapes. Write the number in figures.' : 'Count the shapes. Write the number in words.',
    visual:{kind:'shapes',symbols},answer:i % 2 ? String(count) : smallNumberWords[count]},i);
}

[
  [28,42],[73,61],[85,59],[18,81],[46,45],[27,62],[90,19],[54,55],[34,43],[56,49],
].forEach(([a,b],i) => add('maths','compare',{type:'choice',variant:'bigger',
  prompt:'Which number is bigger?\n' + a + ' or ' + b,answer:String(Math.max(a,b)),options:[String(a),String(b)]},'bigger-'+i));
[
  ['17',17,'31',31],['62',62,'59',59],['nine',9,'9',9],['twenty',20,'12',12],
  ['6 + 5',11,'12',12],['5 + 4',9,'9',9],['30',30,'thirteen',13],
  ['8 + 6',14,'14',14],['95',95,'89',89],['13',13,'twenty-three',23],
  ['seven',7,'10 − 3',7],['16 − 5',11,'13',13],
].forEach(([left,a,right,b],i) => add('maths','compare',{type:'choice',variant:'symbols',
  prompt:'Choose the sign that belongs in the gap.\n' + left + '  ___  ' + right,
  answer:a < b ? '<' : a > b ? '>' : '=',options:['<','>','=']},'sign-'+i));

for (let n = 1; n <= 10; n++) {
  add('maths','doubles',{type:'entry',mode:'numeric',prompt:'What is double ' + n + '?',answer:String(n*2)},n);
  add('maths','halving',{type:'entry',mode:'numeric',prompt:'What is half of ' + n*2 + '?',answer:String(n)},n);
}
entry('maths','halving',[
  ['Share 12 shells equally between two children. How many does each child get?','6','numeric'],
  ['Two children share 10 cards equally. How many does each get?','5','numeric'],
  ['Share 16 cubes equally between two boxes. How many go in each box?','8','numeric'],
  ['Two children share 6 tangerines equally. How many does each get?','3','numeric'],
]);
[
  [2,5],[3,6],[4,7],[3,9],[5,0],[7,5],[9,4],[12,5],[10,3],[6,6],[9,8],[11,4],
].forEach(([a,b],i) => add('maths','calculation',{type:'entry',mode:'numeric',variant:'+',
  prompt:'Add.\n' + a + ' + ' + b + ' = ___',answer:String(a+b)},'add-'+i));
[
  [7,3],[6,5],[8,8],[9,6],[10,7],[11,8],[12,4],[14,6],[13,9],[7,0],[16,2],[15,3],
].forEach(([a,b],i) => add('maths','calculation',{type:'entry',mode:'numeric',variant:'−',
  prompt:'Subtract.\n' + a + ' − ' + b + ' = ___',answer:String(a-b)},'subtract-'+i));
[
  [7,2,5],[8,3,5],[10,4,6],[12,5,7],[9,4,5],[11,3,8],[6,1,5],[5,3,2],[8,0,8],
].forEach((numbers,i) => {
  const missing=i%3;
  add('maths','bonds',{type:'entry',mode:'numeric',prompt:'Find the missing number. The two parts add up to the whole.',
    answer:String(numbers[missing]),visual:{kind:'bond',numbers:numbers.map((n,j) => j === missing ? '?' : n)}},i);
});
[
  ['circle','square'],['triangle','circle','diamond'],['heart','square','square'],['square','triangle'],
  ['triangle','diamond','diamond'],['circle','heart','square'],['diamond','circle','triangle'],['heart','triangle'],
].forEach((pattern,i) => {
  const symbols = [...pattern,...pattern,...pattern.slice(0,i%pattern.length)];
  const next = pattern[symbols.length % pattern.length];
  const answer = shapeNames[next];
  add('maths','patterns',{type:'choice',prompt:'Which shape comes next in the repeating pattern?',
    visual:{kind:'shapes',symbols:[...symbols,'blank']},answer,
    options:[answer,...workbookShapes.filter(shape => shape !== next).slice(0,2).map(shape => shapeNames[shape])]},i);
});
[
  ['square','heart','circle','triangle','diamond','triangle'],
  ['diamond','square','triangle','circle','triangle','heart'],
  ['triangle','circle','heart','square','circle','diamond'],
  ['circle','diamond','square','heart','square','triangle'],
].forEach((symbols,i) => {
  const visual = {kind:'shape-line',symbols};
  const number = symbols.indexOf('heart')+1;
  const at = i+1;
  const repeated = symbols.find(shape => symbols.indexOf(shape) !== symbols.lastIndexOf(shape));
  const pair = (a,b) => a + ' and ' + b;
  add('maths','line-shapes',{type:'choice',prompt:'Which number has a heart above it?',
    visual,answer:String(number),options:[String(number),String(number % 6 + 1),String((number+1) % 6 + 1)]},'number-'+i);
  add('maths','line-shapes',{type:'choice',prompt:'Which shape is above ' + at + '?',
    visual,answer:shapeNames[symbols[i]],options:[shapeNames[symbols[i]],...workbookShapes.filter(s => s !== symbols[i]).slice(0,2).map(s => shapeNames[s])]},'shape-'+i);
  const first=symbols.indexOf(repeated)+1;
  const last=symbols.lastIndexOf(repeated)+1;
  const other=[1,2,3,4,5,6].filter(n => n !== first && n !== last);
  add('maths','line-shapes',{type:'choice',prompt:'Which two numbers have a ' + repeated + ' above them?',
    visual,answer:pair(first,last),options:[pair(first,last),pair(first,other[0]),pair(other[1],last)]},'pair-'+i);
});
entry('maths','money',[
  ['A pencil costs 3 cedis. You pay with 10 cedis. How many cedis are left after you pay?','7','numeric'],
  ['You have 18 pesewas and spend 6 pesewas. How many pesewas are left?','12','numeric'],
  ['A snack costs 4 cedis. You have 13 cedis. How many cedis are left if you buy it?','9','numeric'],
  ['You save 7 cedis on Monday and 5 cedis on Tuesday. How many cedis did you save?','12','numeric'],
  ['You have 8 pesewas and find 6 more. How many pesewas do you have now?','14','numeric'],
  ['You have 19 pesewas. A sticker costs 7 pesewas. How many pesewas are left if you buy it?','12','numeric'],
]);

entry('maths','problems',[
  ['You have 7 grapes. You eat 2. How many are left?','5','numeric'],
  ['There are 4 ducks. Three more come. How many now?','7','numeric'],
  ['You have 9 crayons. You give away 3. How many are left?','6','numeric'],
  ['You have 5 blue beads and 4 red beads. How many beads altogether?','9','numeric'],
  ['Five birds are on a wall. Four fly away. How many stay?','1','numeric'],
  ['A box holds 12 pencils. Three are taken out. How many stay in the box?','9','numeric'],
  ['You have 15 stickers. You give 4 to a friend. How many stickers are left?','11','numeric'],
  ['Six children are playing. Five more join. How many are playing now?','11','numeric'],
  ['There are 7 books on one shelf and 6 on another. How many books altogether?','13','numeric'],
]);
choices('maths','shapes',[
  ['Which flat shape has three straight sides?','Triangle','Square','Circle'],
  ['What shape is a ball?','Sphere','Cube','Circle'],
  ['What shape is a dice?','Cube','Cylinder','Square'],
  ['Which shape has no corners?','Circle','Rectangle','Triangle'],
  ['Which solid shape has two flat circular faces?','Cylinder','Cone','Sphere'],
]);
choices('maths','fractions',[
  ['A sandwich is cut into two equal pieces. What is one piece?','One half','One quarter','One whole'],
  ['A cake is cut into four equal pieces. What is one piece?','One quarter','One half','One whole'],
  ['A pizza has all four pieces still together. How much pizza is there?','One whole','One quarter','One half'],
  ['Which gives two people a fair share?','Two equal pieces','One big and one small piece','One person keeps it all'],
]);
choices('maths','symmetry',[
  ['Which fold makes the left and right halves of a rectangle match?','Straight down the middle','Along one edge','Through one corner only'],
  ['Which capital letter has a vertical line of symmetry?','A','F','L'],
  ['When a shape is folded on its line of symmetry, what happens?','The two halves match','One half gets bigger','The corners disappear'],
]);
for (const [i,axis,centred] of [[1,'vertical','B'],[2,'horizontal','A']]) {
  add('maths','symmetry',{type:'choice',prompt:'Along which line could you fold the rectangle so that the two halves match?',
    visual:{kind:'fold',axis,centred},answer:'Line ' + centred,options:['Line A','Line B']},'fold-'+i);
}
choices('maths','time',[
  ['What day comes after Tuesday?','Wednesday','Thursday','Monday'],
  ['What day comes before Sunday?','Saturday','Friday','Monday'],
  ['What month comes after May?','June','July','April'],
  ['What month comes before December?','November','October','January'],
  ['Which usually takes longer?','Eating lunch','Tying one shoelace','Opening a door'],
  ['Which usually takes the shortest time?','Putting on one sock','Reading a book','Walking to school'],
]);
choices('maths','length',[
  ['A pencil and ruler start at the same edge. The ruler reaches farther. Which is shorter?','The pencil','The ruler','They are the same length'],
  ['Which is usually longer?','A school bus','A pencil','A spoon'],
  ['How can you compare the lengths of two ribbons?','Line up their starting ends','Check their colours','Weigh them'],
]);

choices('english','reading',[
  ['Who brought the bag?','Esi','Yaw','A teacher'],
  ['Where was the bag?','Beside a bench','Under a tree','In class'],
  ['Why did they go inside?','It began to rain','The bell rang','They lost the bag'],
  ['What was inside the bag?','Books','Crayons','A snack'],
], 'Esi brought a bag of books to school. She put it beside a bench. Yaw sat next to her. When it began to rain, they took the bag inside.');
choices('english','reading',[
  ['What did Kwame find?','A shell','A pebble','A stick'],
  ['Where did Kwame put it?','In his pocket','On a shelf','In a bucket'],
  ['Who did he show it to?','His sister','His teacher','His friend'],
], 'Kwame found a small shell on the beach. He put it in his pocket. At home, Kwame showed it to his sister.', 'beach-');
const schoolPassage = '1. The kind gardener brought seeds.\n2. The small class walked to a sunny garden.\n3. The children dug and planted.\n4. They put water in a blue bucket near the bench.';
choices('english','reading',[
  ['Where did the class go?','A garden','A market','A library'],
  ['What did the gardener bring?','Seeds','Books','Cups'],
  ['What colour was the bucket?','Blue','Green','Red'],
],schoolPassage,'garden-');
choices('english','grammar',[
  ['Which word describes the gardener in sentence 1?','kind','brought','seeds'],
  ['Which two words from sentence 2 are nouns?','class and garden','small and sunny','the and a'],
  ['Which two words from sentence 3 are verbs?','dug and planted','the and children','children and planted'],
  ['Which two words from sentence 2 are adjectives?','small and sunny','class and garden','class and walked'],
],schoolPassage,'garden-');
for (const [index,prompt,words] of [
  [1,'From sentence 2, type the two nouns. Separate them with a comma.', ['class','garden']],
  [2,'From sentence 3, type the two verbs. Separate them with a comma.', ['dug','planted']],
  [3,'From sentence 2, type the two adjectives. Separate them with a comma.', ['small','sunny']],
]) {
  add('english','grammar',{type:'entry',prompt,passage:schoolPassage,answer:words.join(', '),words},'garden-write-'+index);
}
choices('english','alphabet',[
  ['Put these five words in ABC order: seeds, bucket, garden, bench, water.',
    'bench, bucket, garden, seeds, water','bucket, bench, garden, seeds, water','bench, bucket, seeds, garden, water'],
],schoolPassage,'garden-');
for (const [word,answer] of [['gardener','3'],['bucket','2'],['bench','1'],['water','2']]) {
  add('english','syllables',{type:'entry',mode:'numeric',prompt:'How many syllables are in “' + word + '”?',answer,passage:schoolPassage},'garden-'+word);
}
choices('english','writing',[
  ['Which words make a complete sentence?','The cat ran home.','The fast cat.','In the garden.'],
  ['Which sentence tells who did something and what they did?','Ama painted a star.','The shiny star.','Under the desk.'],
]);
manual('english','writing','Imagine you saw a bird at school. Write one sentence about what it did.',
  'Mark correct for one complete on-topic sentence with a capital letter, sensible spelling and ending punctuation.', 'writing');
manual('english','writing','Imagine someone left a lunch box in the playground. Write one sentence about what you do.',
  'Mark correct for one complete on-topic sentence with a capital letter, sensible spelling and ending punctuation.', 'writing', 'lunch-writing');
choices('english','spelling',[
  ['Which spelling fits? I ___ a book.','have','hav','haev'], ['Which spelling fits? ___ are my friends.','They','Thay','Thei'],
  ['Which spelling fits? Come ___ me.','with','wif','whith'], ['Which spelling fits? I ___ play.','can','kann','cann'],
  ['Which spelling fits? ___ is my coat?','Where','Wher','Were'], ['Which spelling fits? I went ___ my bag.','for','fro','forr'],
]);
choices('english','grammar',[
  ['Which word names a thing? “The small dog jumps.”','dog','small','jumps'],
  ['Which word tells what she does? “Sena opens the box.”','opens','Sena','box'],
  ['Which word describes the cup? “I have a green cup.”','green','have','cup'],
  ['Pick the verb. “The children sing.”','sing','children','the'],
  ['Pick the adjective. “The cold drink is mine.”','cold','drink','mine'],
  ['Which word is a noun? “A red kite flies.”','kite','red','flies'],
]);
choices('english','articles',[
  ['I see ___ orange.','an','a'], ['Kojo found ___ blue hat.','a','an'],
  ['The cat is beside me. What word fits? “___ cat is mine.”','The','An'],
]);
choices('english','punctuation',[
  ['Which sentence is written correctly?','The fish can swim.','the fish can swim.','The fish can swim?'],
  ['What goes at the end? “Where are you going___”','?','.','A capital letter'],
  ['What needs a capital letter? “we went home.”','we','went','home'],
  ['What goes at the end? “I like fruit___”','.','?',','],
]);
choices('english','sentences',[
  ['Which one asks a question?','Can you swim?','I can swim.','We went swimming.'],
  ['Which one is a statement?','The bag is red.','Is the bag red?','Where is the bag?'],
  ['Which one asks about a place?','Where is my bag?','My bag is in the hall.','Is that a bag?'],
]);
choices('english','alphabet',[
  ['Which list is in ABC order?','ant, bus, cat','bus, ant, cat','cat, bus, ant'],
  ['Which word comes first in ABC order?','fish','goat','zebra'],
  ['Put cup, egg and desk in ABC order.','cup, desk, egg','egg, desk, cup','desk, cup, egg'],
]);
entry('english','plurals',[['One dish, two ___.','dishes'],['One dog, three ___.','dogs'],
  ['One bus, two ___.','buses'],['One book, four ___.','books']]);
entry('english','compound',[['Join sun and flower to make one word.','sunflower'],
  ['Join foot and ball to make one word.','football'],['Join tooth and brush to make one word.','toothbrush']]);
entry('english','syllables',[['How many syllables are in rabbit?','2','numeric'],
  ['How many syllables are in elephant?','3','numeric'],['How many syllables are in book?','1','numeric']]);

choices('science','body',[
  ['What joins your upper and lower arm?','Elbow','Knee','Ankle'],
  ['What joins your foot and leg?','Ankle','Wrist','Elbow'],
  ['Which body part bends when you sit down?','Knee','Nose','Ear'],
  ['Which body part joins your hand and arm?','Wrist','Ankle','Knee'],
]);
choices('science','senses',[
  ['Which sense helps you tell that a lemon is sour?','Taste','Touch','Hearing'],
  ['Which sense helps you tell a towel is soft?','Touch','Hearing','Sight'],
  ['Which body part helps you smell a flower?','Nose','Eyes','Ears'],
  ['Which sense helps you see the colour of a shirt?','Sight','Smell','Taste'],
  ['Which sense helps you notice the school bell?','Hearing','Taste','Sight'],
]);
choices('science','sound',[
  ['Which thing is making the sound when you ring a bell?','The bell','Your ears','The floor'],
  ['A tap sounds quieter as you move away. Where is it usually loudest?','Close to the tap','Far from the tap','It is always the same'],
  ['What body part lets you hear the bell?','Ears','Eyes','Tongue'],
  ['Which word describes the sound of a whisper?','Quiet','Bright','Sharp to touch'],
]);

choices('science','body',[
  ['Which part closes over your eye when you blink?','Eyelid','Eyebrow','Lip'],
  ['What are the lines of hair above your eyes called?','Eyebrows','Teeth','Eyelids'],
  ['Which parts help you bite your food?','Teeth','Lips','Ears'],
  ['Which part moves inside your mouth when you talk?','Tongue','Eyebrow','Eyelid'],
  ['Which parts are around the opening of your mouth?','Lips','Ears','Eyebrows'],
  ['What part of your body has your face on it?','Head','Knee','Hand'],
  ['Which part of your leg bends as you get ready to kick a ball?','Knee','Wrist','Elbow'],
  ['True or false? Two children can both have eyes and still have different eye colours.','True','False'],
  ['True or false? Everyone in a class has the same shoe size.','False','True'],
  ['True or false? Two children may be different heights.','True','False'],
],undefined,'workbook-');
manual('science','body','With an adult later: draw a face and label the head, eyebrows, eyes, eyelids, ears, lips, teeth and tongue.',
  'Check each label points to the right feature. Have him show you the difference between an eyebrow and an eyelid.','observe','face');
const sensesBank = ['Eyes','Ears','Nose','Mouth','Skin'];
for (const [verb,organ] of [['see','Eyes'],['hear','Ears'],['smell','Nose'],['taste','Mouth'],['feel things by touching','Skin']]) {
  add('science','senses',{type:'choice',prompt:'Choose from the word bank. You can ' + verb + ' with your ___.',
    answer:organ,options:sensesBank},'organ-'+organ);
}
choices('science','senses',[
  ['How many main senses have you learnt about?','Five','Three','Four'],
  ['Which part of your mouth helps you taste food?','Tongue','Teeth','Lips'],
  ['Which sense can tell you that an orange has been peeled nearby with your eyes closed?','Smell','Sight','Touch'],
  ['True or false? You can use your skin to feel whether something is warm.','True','False'],
  ['True or false? Your nose is the part you use to hear a drum.','False','True'],
],undefined,'workbook-');
choices('science','sound',[
  ['True or false? Cats usually bark when they want attention.','False','True'],
  ['Which sound might you hear from a cat?','Meow','Bark','Quack'],
  ['Which one is the sound a dog makes?','Bark','Meow','Buzz'],
],undefined,'workbook-');

choices('computing','parts',[
  ['Which part shows text and pictures?','Monitor','Mouse','Keyboard','System unit'],
  ['Which part do you use to type your name?','Keyboard','Monitor','Mouse','System unit'],
  ['Which part can move the pointer?','Mouse','Monitor','System unit','Keyboard'],
  ['Which part is the box that holds the desktop computer’s main working parts?','System unit','Keyboard','Mouse','Monitor'],
]);
choices('computing','uses',[
  ['Which job can a computer help a librarian do?','Find a book in the catalogue','Carry the books','Fix a broken shelf'],
  ['Which best describes what a computer does?','Follows instructions to work with information','Just shows the time','Can only play games'],
  ['How can a computer help in a shop?','Work out the total price','Carry the shopping bag','Sweep the floor'],
]);
choices('computing','algorithms',[
  ['What is an algorithm?','Steps in order to do a task','A kind of screen','A random list of words'],
  ['Which comes first when putting on shoes and socks?','Put on socks','Tie the laces','Put on shoes'],
  ['The robot turns the wrong way. What should you do?','Check and fix the instructions','Make the grid bigger','Repeat the same route without changing it'],
]);
[
  [[2,0,0],[0,2]], [[2,2,0],[1,0]], [[0,0,1],[2,2]], [[0,2,2],[2,0]],
  [[1,0,1],[0,2]], [[2,1,0],[0,0]], [[1,2,3],[2,0]], [[0,1,2],[2,2]],
].forEach(([start, goal], i) => add('computing','grid',{type:'grid',
  prompt:'Program the robot to finish on the star.', start, goal},i));
manual('computing','mouse','With an adult later: open Paint on a computer and draw a rectangle and an oval with a mouse.',
  'Mark correct if he independently clicks, holds, drags and releases to draw both shapes. Ask him to move one shape if Paint supports it.');

choices('french','greeting',[
  ['What do you say to greet your teacher in the morning?','Bonjour','Au revoir','Bonsoir'],
  ['Which phrase means goodbye?','Au revoir','Bonjour','Bonsoir'],
  ['What greeting means good evening?','Bonsoir','Bonjour','Au revoir'],
]);
choices('french','alphabet',[
  ['Which letter is missing? A, B, ___, D','C','E','F'],
  ['Which letter is missing? L, M, ___, O','N','K','P'],
  ['Which letter comes before Z?','Y','W','X'],
]);
manual('french','alphabet','With an adult later: say five letters of the alphabet in French.',
  'Choose five letters that were practised at school. Mark correct if he says at least four with the taught French letter names.');
choices('french','numbers',[
  ['Which word means seven?','sept','six','cinq'], ['Which number is huit?','8','7','9'],
  ['Which word means ten?','dix','deux','neuf'], ['Which number is quatre?','4','3','5'],
  ['Which word means one?','un','deux','trois'], ['Which number is deux?','2','1','3'],
  ['Which word means three?','trois','dix','six'], ['Which number is cinq?','5','4','6'],
  ['Which word means six?','six','sept','dix'], ['Which number is neuf?','9','6','10'],
]);
choices('french','introduction',[
  ['Which sentence tells someone your name?','Je m’appelle Ama.','J’ai six ans.','Au revoir.'],
  ['Which sentence means “I am six years old”?','J’ai six ans.','Je m’appelle Kofi.','Bonjour.'],
  ['What is this question asking? “Quel âge as-tu ?”','How old are you?','What is your name?','How are you?'],
]);
choices('french','vocabulary',[
  ['What does “le chat” mean?','Cat','Dog','Bird'], ['What does “le chien” mean?','Dog','Cat','Fish'],
  ['What does “la sœur” mean?','Sister','Brother','Mother'], ['Which word means father?','le père','la mère','le frère'],
]);
manual('french','oral','With an adult later: greet them, tell them your name and age in French, and count to ten.',
  'Mark correct if he greets, says his name and age in French, and counts from un to dix with no prompt.');

choices('history','family',[
  ['Who is your father’s mother?','Grandmother','Sister','Brother'],
  ['Which tells us about someone’s family?','Who their sister is','What colour the sky is','What time school starts'],
  ['Which could be a fact about you?','When your birthday is','The name of every ocean','The length of a bus'],
]);
choices('history','timeline',[
  ['Which will usually happen first in your timeline?','You were a baby','You started school','You finished Year 1'],
  ['Put these in order from earliest to latest.','Baby → first day at school → today','Today → baby → first day at school','First day at school → today → baby'],
  ['What does a timeline show?','Events in order','A map of a room','How long a pencil is'],
]);
choices('history','photos',[
  ['A photo shows three people beside a cake. What can you see for sure?','Three people are beside a cake','It was taken on a Tuesday','It was taken at noon'],
  ['A photo shows a child with a red bag. What can you tell from the picture?','The colour of the bag','The child’s name','The date it was taken'],
  ['A photo shows a wet playground. What might you need to ask someone?','When the photo was taken','Whether there are puddles','Whether the ground is wet'],
]);
manual('history','photos','With an adult later: look at a family photo and point out one fact you can see.',
  'Mark correct if he describes one visible fact and asks one question the photo alone cannot answer.');

choices('geography','earth',[
  ['What is the name of the planet we live on?','Earth','Mars','Jupiter'],
  ['Which of these is a continent?','Africa','Atlantic','Ghana'],
  ['Which of these is an ocean?','Atlantic','Africa','Europe'],
  ['Which is a sea?','Mediterranean','Africa','Ghana'],
]);
choices('geography','directions',[
  ['On a compass, which direction is opposite north?','South','East','West'],
  ['On a compass, which direction is opposite east?','West','South','North'],
  ['On a map with north at the top, what direction is to the right?','East','West','South'],
]);
choices('geography','school',[
  ['What could help a new pupil find the classroom?','A map of the school','A photo of the sky','A list of lunch choices'],
  ['Which place might you visit at school to borrow a book?','Library','Playground','Kitchen'],
  ['Which would help you draw a map of your school?','Where the rooms and gates are','The names of everyone in class','What you ate for breakfast'],
]);
manual('geography','school','With an adult later: draw two places at school and give directions from one to the other.',
  'Mark correct for two recognisable places and directions someone could follow in the drawing.');
addGeographyQuestions(add,manual);

choices('robotics','walking',[
  ['What movement does the Walking Robot show?','Stepping','Blowing air','Spinning riders in a circle'],
  ['What part of a walking model moves to make it step?','Its legs','Its label','Its battery case'],
]);
choices('robotics','fan',[
  ['Which part pushes the air when a fan is switched on?','The turning blades','The handle','The stand'],
  ['What changes when an electric fan is switched on?','The blades spin','The switch makes wind by itself','The stand walks'],
]);
choices('robotics','carousel',[
  ['How does a merry-go-round usually move?','It turns around a centre','It steps forwards','It flies in a straight line'],
  ['Where might someone use a full-size merry-go-round?','An amusement park','A library desk','A bus stop'],
]);
addRoboticsQuestions(add);
manual('robotics','notes','With an adult later: explain the three school builds using your class notes or models.',
  'Choose two builds. Ask him to compare what they do and give one history fact or class SDG link for each. Use his class notes to check.');
for (const [skill,[prompt,rubric]] of Object.entries(roboticsActivities)) {
  manual('robotics',skill,prompt,rubric);
}

export { bank };
