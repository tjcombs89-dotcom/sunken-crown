// The story told outside the fighting. Scenes play once, before the run they belong to; the hub keeps them for reading again.
// at: the run a scene opens. 9.5 is the morning after the city sinks. Each line is [who speaks, words]; an empty name is the narrator.
export const SCENES = [
  { at: 0, title: 'The hammer under the temple', lines: [
    ['', 'Kallias is the greatest inventor Atlantis has ever had. He gave the city its lamps, its ships that sail without wind, and its bronze soldiers. Nobody has told him no in thirty years.'],
    ['Theano, astronomer', '“I was his partner. I did the sums for his last machine, the Portion Engine. It hammers the bedrock under Poseidon\'s temple and catches the light that breaks loose.”'],
    ['Theano, astronomer', '“Every blow is an earthquake. A few hundred more and the island breaks off and sinks. I showed him the sum. He laughed, and asked me how loud it would be.”'],
    ['', 'The temple stands at the centre of three rings of water. The bridges are shut and the soldiers are his. You start on the outermost quay.']] },
  { at: 3, title: 'He is showing off', lines: [
    ['Kallias, over the city horns', '“So you are the one breaking my soldiers. Good! I have needed someone to test them on.”'],
    ['Theano, by signal mirror', '“The blows are coming faster. He turned the Engine up the moment you took the harbour. I think he is showing off for you.”'],
    ['Kallias, over the city horns', '“Poseidon shook this island once in a hundred years, and they built him a temple. I do it before breakfast.”']] },
  { at: 6, title: 'What the king was paid', lines: [
    ['', 'The outer city is under water. Its people sleep on the racecourse, on the lawns, on any stair that is still dry.'],
    ['Theano, by signal mirror', '“The king knew. Kallias sold him extra years of life, made from the same stolen light. The price was the temple.”'],
    ['Kallias, over the city horns', '“Theano, are you still doing sums? Come and hear it run. You will forget there was ever a number.”']] },
  { at: 9, title: 'The last blow', lines: [
    ['Kallias', '“Listen. That is not my Engine any more. That is the god, hitting back. We have been talking all night, he and I.”'],
    ['Theano, by signal mirror', '“The great hammer is up. If it falls once more, we lose the island. Whatever you do, do not let it fall.”']] },
  { at: 9.5, title: 'Under the sea', lines: [
    ['', 'You wake beside the fountain. Where the sky was, there is water, and a wall of air holding it back.'],
    ['Theano', '“I turned the fountain into a bell of air before the wave came. Most of the boats got away. We did not.”'],
    ['Theano', '“I should say I am sorry. I should say a great many things. But listen first.”'],
    ['', 'Far off, at the centre of the drowned city, something is still hammering.'],
    ['Theano', '“He is alive down there, and he is turning it up. The next island to go is Thera. After that, the whole coast of Greece. Take this charm. You can breathe for as long as it glows.”']] },
  { at: 13, title: 'A slate on a fishing line', lines: [
    ['Theano', '“The boats you freed reached Thera. Someone lowered a slate to us on a fishing line. It says: we are safe, thank you, why is the sea shaking?”'],
    ['Kallias, through the water', '“You drowned, and you still came to work. I admire that. I never slept much either.”'],
    ['Theano', '“His soldiers rusted, and the reef grew into them. They are still following his last order. Nobody is left to give them another one.”']] },
  { at: 16, title: 'The question', lines: [
    ['Theano', '“I found his last notebook. He stopped wanting the light a long time ago. He wants the god to answer him. He will break the floor of the sea to get an answer.”'],
    ['Kallias, through the water', '“You checked my sums for ten years, Theano. Check this one. If the sea has no floor, where does the god stand?”'],
    ['Theano', '“I did check it. That is why you have to hurry.”']] },
  { at: 19, title: 'The other sum', lines: [
    ['Theano', '“I know how to stop it. The stolen light is what lifts the hammer. Break the heart of the Engine and the light goes home, into the ground.”'],
    ['Theano', '“All of it. Out of the fountain too, and out of my bell of air. Yes, I did that sum. Go anyway.”'],
    ['Kallias', '“You came back! Everyone else only ever told me to stop. You came all this way down to hear it.”']] },
];
// Words on the black screen after each half, and the button that leaves it
export const ENDINGS = [
  { lines: ['You beat him, and it changes nothing. Kallias laughs, breaks the lever off in his hand, and the great hammer falls.', 'In a single day and night of earthquakes and floods, Atlantis goes under.'], go: 'Open your eyes' },
  { lines: ['The hammer hangs still. The light goes home, and the bell of air lets go of the ground. Air rises. It carries Theano and the last of Atlantis up with it, into a morning full of boats.', 'Long after, an old priest in Egypt told a traveller from Athens about a city under the sea. The traveller thought it was only a story.'], go: 'The night before' },
];
// What the hub says, by how many runs are won
export const STORY = ['Kallias has built an Engine that shakes the ground, and he will not turn it off. If it runs to the end, Atlantis sinks. Someone has to reach him first.',
  'The Salt Stairs are free. It is one street in a very large city, but it is a start.', 'The market lamps are lit. People have begun to say your name.', 'The first bridge is open. On the Great Ring they still think the shaking is part of the show.',
  'The crowd listened. Now the men who own the crowd are listening too.', 'The foundries are cold. The fountain here ran thin this morning.', 'The outer city is under water, and its people are safe on the Great Ring. He can still be stopped.',
  'The guards have opened the gardens to anyone who needs high ground.', 'The buyers have fled. Only the king stands between you and the temple.', 'You have the key. The fountain is dry. Go and stop him.',
  'You failed, and Atlantis sank. The Engine is still hammering at the bottom of the sea, and Greece is next.', 'The Drowned Stairs are quiet. The charm held, and so did you.', 'The market lamps are lit again, this time by jellyfish. Theano says it is an improvement.',
  'The gate is open. A slate came down from Thera on a fishing line.', 'The stands are silent at last. Theano is writing down the names she remembers.', 'The vents are open and the Engine is running hot. He will have noticed.', 'Talos is down for the second time. The way to the inner ring is clear.',
  'The garden is still. The hammer is close enough to feel in your teeth.', 'The Oracle has stopped speaking. She finished on the word “Greece”.', 'The king is at rest. There is nothing left between you and Kallias.',
  'The Engine is still, and the coast is safe. Here at the fountain it is still the night before.'];
