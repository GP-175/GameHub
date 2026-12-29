export const geographySkills = {
  earth: 'The Earth, land, air and water',
  continents: 'Continents and world maps',
  oceans: 'Oceans and seas',
  directions: 'Left, right and compass directions',
  position: 'Position words',
  classroom: 'Classrooms and room plans',
  school: 'My school',
};

// Pin positions match the simplified world map. Descriptions give spatial cues
// without naming the places, and are also read by screen readers.
const points = {
  'North America': [23,23,'on the large land area at the upper left'],
  'South America': [34,60,'on the long land area at the lower left'],
  Europe: [55,22,'on the smaller land area directly above the middle land area'],
  Africa: [55,48,'on the land area in the middle, below Europe'],
  Asia: [77,25,'on the large land area at the upper right'],
  Oceania: [88,65,'on the land area at the lower right'],
  Antarctica: [54,92,'on the land along the bottom edge'],
  'Pacific Ocean': [12,53,'in the water to the left of the Americas'],
  'Atlantic Ocean': [42,37,'in the water between the Americas and Africa and Europe'],
  'Indian Ocean': [72,59,'in the water between Africa and Australia'],
  'Arctic Ocean': [63,9,'in the water near the top edge, above Europe and Asia'],
  'Southern Ocean': [75,86,'in the water just above Antarctica'],
};

const roomItems = {
  classroom: ['Teacher’s desk','Board','Window','Pupil desk','Pupil desk','Shelf','Door','Pupil desk','Cupboard'],
  bedroom: ['Bed','Window','Desk','Rug',null,'Chair','Door',null,'Cupboard'],
};

export function addGeographyQuestions(add, manual) {
  function checks(skill, variant, rows) {
    for (const [id,prompt,answer,...distractors] of rows) {
      add('geography',skill,{type:'choice',variant,prompt,answer,options:[answer,...distractors]},id);
    }
  }
  function picture(skill, id, prompt, answer, distractors, visual) {
    add('geography',skill,{type:'choice',variant:'picture',prompt,answer,options:[answer,...distractors],visual},id);
  }
  function map(skill, id, prompt, places, answerPlace) {
    const pins = places.map((place,index) => {
      const [x,y,description] = points[place];
      return {label:'ABC'[index],x,y,description};
    });
    const answer = pins[places.indexOf(answerPlace)].label;
    add('geography',skill,{type:'choice',variant:'picture',prompt,answer,
      options:pins.map(pin => pin.label),visual:{kind:'geo-map',pins}},id);
  }

  checks('earth','recall',[
    ['earth-shape','What is the Earth shaped like?','A ball','A flat plate','A cube'],
    ['breathing','What do we need to breathe?','Air','Land','Sand'],
    ['pinwheel','What makes a pinwheel turn on a windy day?','Moving air','The ground','Sunlight'],
    ['earth-surface','What covers most of the Earth’s surface?','Water','Land','Buildings'],
    ['air','Where is the air when you are standing in the playground?','All around you','Only behind you','Only under the ground'],
    ['land','Which could you stand on without being in the water?','A grassy field','The middle of the ocean','The air above a hill'],
  ]);
  picture('earth','globe','What is this model of the Earth called?','A globe',['A compass','A classroom plan'],{kind:'geo-globe'});
  picture('earth','scene-water','Which letter is on the water?','C',['A','B'],{kind:'geo-landscape'});
  picture('earth','scene-land','Which letter is on the land?','B',['A','C'],{kind:'geo-landscape'});
  picture('earth','scene-air','A bird is flying above the ground. Which letter is in the air where it could fly?','A',['B','C'],{kind:'geo-landscape'});

  checks('continents','recall',[
    ['count','How many continents are there?','Seven','Five','Ten'],
    ['what-continent','What is a continent?','A very large area of land','A small pond','A type of cloud'],
    ['map-purpose','Why would you look at a world map?','To find where places are on Earth','To hear the wind','To find out what time it is'],
    ['joined-land','Can two continents be joined by land?','Yes, some are joined','No, there is always an ocean between them','Only when it rains'],
    ['asia-size','Which is the largest continent?','Asia','Europe','Oceania'],
    ['smallest','Which is the smallest continent shown in our book?','Oceania','North America','Africa'],
    ['coldest','Which continent is the coldest?','Antarctica','Africa','South America'],
    ['ghana','Which continent is Ghana on?','Africa','Europe','South America'],
    ['canada','Which is the largest country in North America?','Canada','Ghana','Australia'],
    ['africa-countries','About how many countries are in Africa?','More than 50','Fewer than 5','Only one'],
    ['islands','Which continent in our book includes Australia and many islands?','Oceania','Europe','Antarctica'],
    ['andes','On which continent would you find the Andes mountains?','South America','Europe','Oceania'],
    ['europe-countries','Which of these is a small continent with many countries?','Europe','Asia','South America'],
    ['victoria-falls','On which continent is Victoria Falls?','Africa','Antarctica','North America'],
    ['solomon-islands','The Solomon Islands are part of which continent in our book?','Oceania','Africa','Europe'],
  ]);
  map('continents','map-north-america','Tap North America.',['Asia','South America','North America'],'North America');
  map('continents','map-south-america','Tap South America.',['South America','North America','Africa'],'South America');
  map('continents','map-europe','Tap Europe.',['Asia','Europe','South America'],'Europe');
  map('continents','map-africa','Tap Africa.',['South America','Oceania','Africa'],'Africa');
  map('continents','map-asia','Tap Asia.',['Asia','Europe','North America'],'Asia');
  map('continents','map-oceania','Tap Oceania.',['South America','Oceania','Antarctica'],'Oceania');
  map('continents','map-antarctica','Tap Antarctica.',['Antarctica','Asia','South America'],'Antarctica');

  checks('oceans','recall',[
    ['ocean-count','How many oceans are there?','Five','Seven','Three'],
    ['largest-ocean','Which ocean is the largest and deepest?','Pacific Ocean','Arctic Ocean','Atlantic Ocean'],
    ['ocean-cover','About how much of the Earth’s surface is covered by oceans?','Nearly three quarters','Nearly one quarter','None of it'],
    ['sea-ice','Which ocean near the North Pole has sea ice?','Arctic Ocean','Indian Ocean','Atlantic Ocean'],
    ['sea-size','Which is usually smaller, a sea or an ocean?','A sea','An ocean','They are always the same size'],
    ['sea-water','What kind of water is in seas and oceans?','Salt water','Rainwater','Sweet water'],
    ['between-land','A smaller area of salt water is partly surrounded by land. What might it be?','A sea','A continent','A mountain'],
    ['floor','What is the ocean floor like?','It has high and low places','It is flat everywhere','It floats above the water'],
  ]);
  map('oceans','map-pacific','Tap the Pacific Ocean.',['Arctic Ocean','Indian Ocean','Pacific Ocean'],'Pacific Ocean');
  map('oceans','map-atlantic','Tap the Atlantic Ocean.',['Atlantic Ocean','Pacific Ocean','Indian Ocean'],'Atlantic Ocean');
  checks('oceans','recall',[
    ['between-europe-america','Which ocean is between Europe and North America?','Atlantic Ocean','Indian Ocean','Southern Ocean'],
    ['north-of-greenland','Which ocean is between Greenland and the North Pole?','Arctic Ocean','Pacific Ocean','Indian Ocean'],
  ]);
  map('oceans','map-indian','Tap the Indian Ocean, between Africa and Australia.',['Pacific Ocean','Indian Ocean','Arctic Ocean'],'Indian Ocean');
  map('oceans','map-arctic','Tap the Arctic Ocean, near the North Pole.',['Southern Ocean','Pacific Ocean','Arctic Ocean'],'Arctic Ocean');
  map('oceans','map-southern','Tap the ocean around Antarctica.',['Southern Ocean','Arctic Ocean','Atlantic Ocean'],'Southern Ocean');
  picture('oceans','floor-low','Which letter is at the deepest point in this picture of the ocean floor?','B',['A','C'],{kind:'geo-floor'});
  picture('oceans','floor-high','Which letter is at the top of the underwater hill?','A',['B','C'],{kind:'geo-floor'});

  checks('directions','recall',[
    ['your-left','Hold a pencil in your left hand. Which hand is still empty?','Your right hand','Your left hand','Both hands'],
    ['turn-right','You are facing the board. The door is on your right. Which way do you turn towards the door?','Right','Left','Straight ahead'],
  ]);
  picture('directions','facing-away','You and the child are both looking towards the top of the picture. Which letter is by the child’s left hand?','A',['B'],{kind:'geo-person',facing:'away'});
  picture('directions','facing-you','The child is looking at you. Which letter is by the child’s left hand?','B',['A'],{kind:'geo-person',facing:'towards'});
  picture('directions','facing-right','The child is looking at you. Which letter is by the child’s right hand?','A',['B'],{kind:'geo-person',facing:'towards'});
  picture('directions','table-left','You are standing at the bottom of the picture, facing the table. Which object is on your left?','Book',['Pencil','Cup'],{kind:'geo-table'});
  picture('directions','table-right','You are standing at the bottom of the picture, facing the table. Which object is on your right?','Cup',['Book','Pencil'],{kind:'geo-table'});

  const ballQuestions = [
    ['in','In',['On','Under'],'in'],
    ['on','On',['In','Under'],'on top of'],
    ['under','Under',['On','Beside'],'below'],
    ['beside','Beside',['Under','In'],'to the side of'],
    ['near','Near',['Far from','Under'],'close beside'],
    ['far','Far from',['Near','In'],'well away from'],
    ['front','In front of',['Behind','In'],'in front of, with the ball drawn over part of the box'],
    ['behind','Behind',['In front of','On'],'behind, with part of the ball hidden by the box'],
  ];
  for (const [id,answer,options,description] of ballQuestions) {
    picture('position','ball-' + id,'Where is the ball compared with the box?',answer,options,
      {kind:'geo-position',position:id,description:'A ball is ' + description + ' the box.'});
  }
  checks('position','recall',[
    ['schoolbag','A schoolbag is underneath your desk. Where is it?','Under the desk','On the desk','Behind the board'],
    ['desk-next-to','Your chair is next to the teacher’s desk. Which word means next to?','Beside','Under','Far from'],
  ]);

  checks('classroom','recall',[
    ['plan-view','A classroom plan shows the room as if you were looking from where?','Above the room','Under the floor','Through the door'],
    ['model-view','You make a tiny classroom with a cardboard box and small chairs. What have you made?','A model','A photograph','A globe'],
    ['photo','You take a picture of the class with a camera. What have you made?','A photograph','A model','A classroom plan'],
    ['furniture','Which things can you often find in both your classroom and another classroom?','Desks and chairs','Baths and beds','Cookers and fridges'],
    ['label','Why write “door” next to a shape on a room plan?','To show what the shape stands for','To tell who drew it','To show what the door sounds like'],
  ]);
  function room(id, prompt, answer, distractors, name) {
    picture('classroom',id,prompt,answer,distractors,{kind:'geo-room',name,items:roomItems[name]});
  }
  room('find-door','Look at the classroom plan. In which corner is the door?','Bottom left',['Top right','Bottom right'],'classroom');
  room('find-window','Look at the classroom plan. What is in the top-right corner?','Window',['Door','Shelf'],'classroom');
  room('count-desks','How many pupil desks can you see on the classroom plan?','Three',['Two','Four'],'classroom');
  room('teacher-desk','Look at the classroom plan. What is directly below the teacher’s desk?','A pupil desk',['The door','The cupboard'],'classroom');
  room('bedroom-bed','Look at the bedroom plan. What is directly below the bed?','Rug',['Desk','Chair'],'bedroom');
  room('bedroom-desk','Look at the bedroom plan. Which thing is directly to the right of the window?','Desk',['Bed','Cupboard'],'bedroom');
  room('bedroom-cupboard','Which room item is in the bottom-right corner of the bedroom plan?','Cupboard',['Window','Bed'],'bedroom');
  manual('geography','classroom',
    'With an adult later: make a small model of your classroom with blocks or paper. Look down at it, draw a plan and label a door, a window and two other things.',
    'Ask him to tell you how the model and plan differ. Look for a view from above, four labels and positions that match the model.',
    'observe','draw-room-plan');
  manual('geography','position',
    'With an adult later: use a small ball and an open box. Show the ball in, on, under or beside the box. Then show near and far.',
    'Give the instructions one at a time. Ask him to explain where the ball is for each instruction.',
    'observe','ball-and-box');
}
