const diagrams = {
  fan: 'A marks a pack with two cells at the left. B marks the small lever near the bottom. C marks the cylinder behind the red pieces. D marks the red pieces at the right. E marks the wide piece along the bottom.',
  walking: 'A marks a pack with two cells at the left. B marks the small cylinder above the toothed wheels. C marks the toothed wheels. D marks the two orange parts resting on the ground. E marks the large purple piece. F marks a narrow rod between a wheel and an orange part.',
  carousel: 'A marks a pack with two cells at the left. B marks the flat bottom near the posts. C marks the grey cylinder below the centre. D marks the small green piece above it. E marks the purple centre where the arms meet. F marks a figure at the end of an arm.',
  circuit: 'Diagram A has a gap at the switch. Diagram B has a switch touching both contacts.',
};

export function addRoboticsQuestions(add) {
  function choices(skill,variant,rows) {
    for (const [id,prompt,answer,...distractors] of rows) {
      add('robotics',skill,{type:'choice',variant,prompt,answer,options:[answer,...distractors]},id);
    }
  }
  function picture(skill,id,prompt,answer,options,diagram=skill) {
    add('robotics',skill,{type:'choice',variant:'picture',prompt,answer,options,
      visual:{kind:'robotics-diagram',diagram,description:diagrams[diagram]}},id);
  }

  choices('walking','parts',[
    ['power','Which part supplies the energy for the Walking Robot?','Battery','Legs','Body'],
    ['motor','Which part uses electricity to start the robot’s movement?','Motor','Battery holder','Legs'],
    ['gears','What do the gears do when the motor turns?','Pass on the turning movement','Store electricity','Hold the robot upright by themselves'],
    ['body','What is the job of the robot’s body or frame?','Keep the parts in place','Send electricity to the motor','Push against the floor'],
    ['energy-store','Which part stores energy for the robot?','Battery','Gear','Switch'],
    ['floor-contact','Which parts touch the floor as the robot walks?','The legs','The gears','The wires'],
  ]);
  choices('walking','motion',[
    ['switch','What should a working Walking Robot do when you switch it on?','Start taking steps','Start blowing air','Stay still and make light'],
    ['linkage','What do the linkages move on the Walking Robot?','The legs','The battery holder','The switch'],
    ['drive-order','In the Walking Robot, what does the motor turn before the linkages move the legs?','The gears','The base','The switch'],
    ['balance','What helps the Walking Robot move without falling over?','A body that holds the parts steadily','A loose battery pack','Removing one leg'],
  ]);
  choices('walking','observation',[
    ['surface-test','To see whether the surface changes how the robot walks, what should you change?','What the robot walks on','The robot and its batteries too','The number of legs and the floor'],
    ['surface-slower','The same robot walked smoothly on a table and more slowly on a rough mat. Which surface slowed it down in this test?','The rough mat','The table','Both surfaces equally'],
    ['surface-watch','Which observation tells you most about how the robot walks?','How the legs lift and touch down','The colour of its wires','The name on the batteries'],
  ]);
  picture('walking','picture-battery','Look at the Walking Robot. Which letter points to its power source?','A',['A','B','E']);
  picture('walking','picture-gears','Which letter points to the gears that pass on turning movement?','C',['B','C','D']);
  picture('walking','picture-legs','Which letter points to the parts that land on the floor?','D',['C','D','F']);
  picture('walking','picture-linkage','Which letter points to a rod that helps move a leg?','F',['A','E','F']);
  picture('walking','picture-body','Which letter points to the frame that holds the parts?','E',['B','D','E']);

  choices('fan','circuit',[
    ['power','Where does the Mini Electric Fan get its electrical energy?','From the batteries','From the blades','From the base'],
    ['circuit','What do we call a complete path that lets electricity flow?','A circuit','A blade','A support'],
    ['wire','Which parts carry electricity between the batteries and the motor?','Wires','Fan blades','Supports'],
    ['switch','Which part lets you turn the fan on or off?','The switch','The blade','The stand'],
    ['open-circuit','If a wire comes away, why might the fan stop?','The circuit no longer has a complete path','The blades become heavier','The batteries turn into motors'],
    ['holder','What keeps the batteries in place and connects them to the fan’s circuit?','The battery holder','The fan shaft','The upright stand'],
  ]);
  choices('fan','motion',[
    ['motor','Which part turns electrical energy into spinning movement in the fan?','Motor','Switch','Battery holder'],
    ['airflow','What do we call the moving air made by the turning blades?','Airflow','Rotation of the battery','Electricity in a wire'],
    ['energy-order','Which order shows how the fan makes air move?','Battery powers motor, motor turns blades, blades push air','Blades power battery, battery turns motor, motor pushes air','Motor powers battery, battery spins the stand, stand pushes air'],
    ['shaft','The blades are attached to the turning shaft. Which part turns that shaft?','The motor','The base','The switch'],
    ['base','Which part helps the fan stay upright while the blades spin?','The base and support','The fan blades','The wires'],
    ['air-observation','A small paper strip held near the running fan flutters. What is making it move?','Moving air','The battery touching it','The stand shaking it'],
  ]);
  picture('fan','picture-battery','Which letter points to the part that supplies the fan’s electrical energy?','A',['A','B','E']);
  picture('fan','picture-switch','Which letter points to the part used to turn the fan on and off?','B',['B','C','D']);
  picture('fan','picture-motor','Which letter points to the part that turns the blades?','C',['A','C','E']);
  picture('fan','picture-blades','Which letter points to the parts that push the air?','D',['B','D','E']);
  picture('fan','picture-circuit','Which picture shows a switch closing the path so the motor can work?','B',['A','B'],'circuit');

  choices('carousel','circuit',[
    ['power','Which part supplies the electrical energy for the Merry-Go-Round?','Battery','Platform','Decorative horse'],
    ['motor','Which part changes electrical energy into spinning movement?','Motor','Support column','Alligator clip'],
    ['wires','What is the job of the wires and alligator clips?','Connect parts so electricity can reach the motor','Carry the horses around the hub','Make the base stronger'],
    ['switch','What does the switch do?','Opens or closes the circuit','Carries the riders around','Keeps the battery still'],
    ['circuit','When the switch leaves a gap in the circuit, what happens to a working model?','The motor stops getting power','The horses move faster','The base changes shape'],
  ]);
  choices('carousel','motion',[
    ['rotation','What word means turning around a centre?','Rotation','Airflow','Stepping'],
    ['platform','Which part turns and carries the riders on a merry-go-round?','The platform','The base','The battery holder'],
    ['coupling','Which part passes the motor’s turning movement to the hub?','The motor shaft coupling','The switch','The base'],
    ['hub','Which part is in the middle and turns all the arms together?','The hub','The battery','A support column'],
    ['arms','Where are the model horses attached?','At the ends of the rotating arms','Under the battery holder','On the switch'],
    ['circular-path','What path does a horse follow when the project is working?','A circle around the centre','A straight line away from the centre','A zigzag across the floor'],
    ['motor-spins','The motor spins, but the hub stays still. Which connection should you check first?','The coupling between the motor and the hub','The switch label','The paint on the horses'],
  ]);
  choices('carousel','observation',[
    ['base','Which part supports the Merry-Go-Round and helps it stay steady?','The base and support structure','The decorative horses','The moving arms'],
    ['columns','Why are there upright columns in the model?','To hold the rotating part above the motor and battery','To give the motor electricity','To make the horses spin by themselves'],
    ['smooth','What would you see if the model was turning smoothly?','The horses go around without jerking or wobbling','The base tips over on each turn','The horses move straight off the arms'],
  ]);
  picture('carousel','picture-motor','Which letter points to the motor that makes the Merry-Go-Round turn?','C',['A','C','E']);
  picture('carousel','picture-coupling','Which letter points to the connector that passes motion from the motor to the hub?','D',['B','D','F']);
  picture('carousel','picture-hub','Which letter points to the part where the turning arms meet?','E',['C','E','F']);
  picture('carousel','picture-support','Which letter points to the base and supports that keep the model steady?','B',['A','B','D']);
}

export const roboticsActivities = {
  walking: [
    'With an adult later: watch your Walking Robot on a smooth surface and then on a rough one. Say what the legs do and record one difference you notice.',
    'Look for two surfaces tried with the same robot, an observation of its legs, and a comparison based on what he actually saw.',
  ],
  fan: [
    'With an adult later: find the battery, motor, blades, switch and wires on your Mini Electric Fan. Explain how the parts work together to make moving air.',
    'Look for the five parts and the order: the battery supplies energy, the switch and wires complete the circuit, the motor turns the blades, and the blades move air.',
  ],
  carousel: [
    'With an adult later: watch your Merry-Go-Round turn. Describe the horses’ path, how quickly it moves and whether the movement is smooth.',
    'Look for motion around the centre and observations about speed and smoothness that match what he actually saw. Ask him to point out the base and explain what it does.',
  ],
};
