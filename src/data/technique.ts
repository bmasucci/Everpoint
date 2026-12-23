export interface TechniqueTopic {
  slug: string;
  number?: string;
  title: string;
  isRiff?: boolean;
  isNew?: boolean;
  featuredKey?: string;
  markup: string;
}

export const TECHNIQUE_TOPICS: TechniqueTopic[] = [
  {
    slug: 'principles',
    number: '01',
    title: 'Key Principles',
    markup: `# Key Principles
Getting good at anything comes down to one thing: a **large number** of identical repetitions.

Repetitions come out identical when you are in **control**, and control comes from completely relaxed muscles, natural movements and natural angles.
Any unnatural angle in the shoulder, the wrist or anywhere else, like any **stiffness** or tension, is a critical threat to clean playing and calm learning: effort goes to waste, efficiency drops sharply, and your body takes on a lot of strain it doesn’t need.

The second big threat to learning is **rushing**.
Practice with **discipline**, and always at a slow tempo. Start without a metronome: focus on the movement itself and try for a few good repetitions. Then set the metronome to 70 BPM (mainly so that boredom or impatience doesn’t speed you up without you noticing) and play exactly one repetition per click. Once you can play enough clean repetitions in a row, say 10, raise the tempo by 5 BPM.
Be strict about **mistakes that keep coming back**. The occasional slip is fine.

The simplest, most basic technique on the electric guitar is a **downstroke** on the 6th string.`,
  },
  {
    slug: 'guitar',
    number: '02',
    title: 'Holding the Guitar',
    markup: `# How to Hold an Electric Guitar
The body of the guitar rests lightly against yours. If it has **contour cuts**, make full use of them. A correct, completely relaxed position looks a little like holding a rifle: the neck points slightly forward, away from you (at about 45 degrees), and tilts up a little.
When the body sits right, a well-balanced guitar (a Strat or a Superstrat, for example) usually stays in place with **no hands** and no extra effort. That’s a good sign that you’ve found the balance.

With the neck pointing forward, your right shoulder moves back and the arm **relaxes completely**. Its only support, a passive one, is the top of the guitar.
There is now free space in front of you, so your left arm can stay **close to your side**. Never let the left elbow drift out to the left, “into the air”: that leads to strain and costs you efficiency. However hard the part is and whatever pose you play in, the left arm stays at your side.

In a relaxed resting position you can hook the **left thumb** lightly over the top of the neck and lay the edge of your right palm on the strings.

## Common mistakes
The main one is **unnatural angles**. Over time they lead to pain, chronic strain, less efficient movement and, at worst, carpal tunnel syndrome.
Players often turn the guitar **parallel to their body** and pull the neck towards themselves with the left hand. The left arm ends up squeezed uncomfortably against the side and goes numb, the right one is pushed up, and the forearm muscles are stuck in constant tension.

![posture-right]
+ The right shoulder is back, so the right arm is completely relaxed
+ The left arm rests freely
+ The shoulders are level
+ The contour cuts are used, so the whole body is relaxed
+ The guitar stays up on its own
+ The right hand is in front of the bridge: palm mutes have bite, and noise from the thick strings is damped

![posture-wrong]
- The right shoulder is pushed forward and extremely tense
- The left arm is cramped
- The shoulders are uneven
- The guitar doesn’t stay up on its own
- The contour cuts aren’t used, so the player hunches and tenses up
- The right hand is behind the bridge: palm mutes turn to jelly, and noise from the thick strings isn’t damped`,
  },
  {
    slug: 'pick',
    number: '03',
    title: 'Holding the Pick',
    markup: `# How to Hold a Pick
Curl the index finger of your right hand and lay the pick on its **last segment**, the one with the fingertip, so that it covers the segment completely but doesn’t reach the next one (unusual pick sizes can be an exception). The edge of the pick can then rest in the small crease between the segments, which gives you one more point of support.
Put your **thumb** on top so that it covers the whole pick except the tip, but doesn’t stick out far past it, or it will be harder to change the pick’s angle as you play. How much of the tip shows is up to you: adjust it to your taste, your style or a particular part.

With the right grip the pick **hardly moves**, and the hand stays relaxed. That’s why picks with a grippy texture (Dunlop Max-Grip, for example) can play a trick on you: they act as a crutch and hide a grip that was wrong and inefficient from the start.

Turn the tip of the pick **very slightly towards the neck**: if it meets the string at a right angle, it can start slipping out of your fingers. This angle never changes, whatever you play. The other two angles at which the pick meets the string are yours to change and try out, depending on your taste, your style or the part. Just avoid extremes, and always put a clear, clean sound first.

## The three-finger grip
Moving the index finger aside to make room for the middle one has **no practical use**: the hand tenses up more, and the grip is far less stable than the classic one. At most, the middle finger can support the index finger from below, without pressing on the pick itself.

![pick-1]
![pick-2]
![pick-3]
![pick-4]
![pick-5]`,
  },
  {
    slug: 'attack',
    number: '04',
    title: 'Picking Hand: Attack, Downstroke, Palm Mute',
    markup: `# Attack
A stroke of the right hand is a **whipping, throwing** and above all sharp movement. Attack is measured only by sharpness, not by physical strength. The impulse should come only from the wrist (moving apart from the forearm, for the most efficiency), not from the fingers or the forearm. The key to sharpness and snap is the swing: you need it almost everywhere, and it partly keeps the rhythm for you, like a pendulum.

As it strikes, the pick should quickly **punch through the string with its very tip** at a slight glancing angle, most often as close to the bridge as you can: the strings are tighter there, so it is harder to dig in and drag the string. Dragging the string is the main source of sour notes on the thick strings, especially the 6th.

# Picking-Hand Position and Palm Mute
The right hand should lie **across the strings**, not along them, and move away from you, not towards you: that way the movement is bigger and the stroke lighter. In the neutral position the edge of the palm rests on the strings so that the “heart line” falls roughly between the 4th and 5th strings, and as close to the bridge as possible, without touching the bridge itself. That is palm muting.

# The Downstroke and How to Practise It
The downstroke is the most basic and simple technique on the electric guitar, and with palm mute it is even easier than without: the hand rests relaxed instead of hanging in the air. Start at a free tempo, **very slowly**, with an aimed, precise stroke on the 6th string, with a swing.

Once the repetitions are about the same and come easily, move on to the metronome: start at **70 BPM** and raise the tempo by 5 BPM after every 10 clean, solid repetitions in a row, keeping a strict watch for systematic mistakes.

![downstroke-1]
+ A sharp throw from the wrist
+ The hand is relaxed
+ The tip of the pick punches through the string, clean and quick
+ The edge of the palm is in front of the bridge: the palm mute is percussive and tight

![downstroke-2]
- The pick gets chewed up: the attack is smeared
- The string is dragged: sour notes
- The hand is cramped
- The wrist isn’t separate from the forearm: the effort goes the wrong way and pushes the guitar’s body
- The edge of the palm is behind the bridge: the palm mute is jelly-like and smeared`,
  },
  {
    slug: 'left-hand',
    number: '05',
    title: 'Fretting-Hand Position',
    markup: `# Fretting-Hand Position
The left hand has two points of support: the **thumb** and the lower (wide) joint of the index finger.

The thumb almost always stays **behind the neck**, in its upper half, never dropping to the middle, and sits roughly opposite the index and middle fingers. The exceptions are bends and vibrato (when you grip the neck like a vice for support), muting the 6th string (when neither the middle finger nor the edge of the right hand can do it), and the blues grip.

The most important thing for natural, easy movement of the left hand is a **completely straight, relaxed wrist**: the hand doesn’t poke forward or bend at odd angles, it draws back towards you, behind the neck.

## Muting and the Index Finger
Clean playing on a distorted electric guitar (with rare exceptions) means **muting every string you aren’t playing at the moment**, and the index finger does most of that work. In most parts it lies partly across the thin strings, touching them lightly to stop them ringing.

## Fingertips and Just Enough Pressure
One of the main rules of easy, clean technique: every left-hand technique (except the barre) is played with **the very tips of the fingers**. Put the fingertip **as close to the metal fret as you can**, without getting onto it, and lower the finger to the lightest pressure at which the note rings clean, with no buzzing against the frets.

![left-hand]
~ The right fretting-hand position: the wrist completely straight, the fingers tilted and playing with their tips, the thumb on the upper part of the neck, the hand relaxed, the stretch at its widest`,
  },
  {
    slug: 'vibrato',
    number: '06',
    title: 'Vibrato',
    markup: `# Vibrato
Vertical vibrato on the electric guitar is **a series of swings of the note in one direction** (most often 2–3 of them). At the end, vibrato always has to come back to the note it started on instead of breaking off while the string is still pulled.

The point of the skill is to put all the effort into a single movement: **the hand turning on its own axis**. It isn't the fingers that push the string, nor movements in every direction, nor the body shaking. The stiller the neck, the better the chance of a clean, effective movement.

Vibrato is most often done **downwards**: pulling the string down is more natural and easier than pushing it up. On the 1st string, though, pulling down makes no sense, and even on the 2nd an aggressive downward vibrato can sometimes slip off.

## How to practise it
1. Hook the **thumb** over the top of the neck right above where the index finger will fret the string: the neck is held as in a vice, and the thumb is the pivot for the turns.
2. Make sure the **index finger** is drawn back far enough behind the neck and mutes the strings below the fretted one, leaving no gap.
3. Play the note (to begin with, at the **7th or 9th fret of the 3rd string**) and with the fretting hand **slowly** practise a sharp but controlled swing down, followed by a slow return to the note:

![vibrato-exercise]
~ Slow, controlled downward swing and return

![vibrato-good-2]
+ Correct vibrato

![vibrato-wrong]
- Wrong vibrato`,
  },
  {
    slug: 'thrash-riff',
    title: 'Thrash Metal Riff',
    isRiff: true,
    isNew: true,
    featuredKey: 'ThrashRiff',
    markup: `# Thrash Metal Riff
The original is played in eighths (two strokes to one metronome click) at **200 BPM**, which is pretty fast. The main focus here is keeping the noise under control when you change positions.

![thrash-slow]
~ Slowly

![thrash-fast]
~ At full speed

## Step by step
1. The riff starts on a **C fifth**: in standard tuning it sits at the 3rd fret of the 5th string. Play it in sync, with no stray notes or scraping; the index finger of your fretting hand lies on the thin strings and mutes them all the time.
2. From the C fifth, make a sharp, clean **slide two frets up** (to the D fifth) without easing the pressure, and pick again after the slide.
3. Next comes the open 6th string with palm mute. Bring the **edge of your picking hand** onto the strings first, then gently relax the fingers of your fretting hand before lifting off the fifth.
4. With the palm mute in place, play two downstrokes on the open 6th string.
5. Carefully lift your picking hand and fret the fifth in sync with the stroke of the picking hand.
6. Then come 3 more separated fifths — one on the 5th string and two on the 6th, each after two palm-muted downstrokes on the 6th string.
7. Always know **how many strings** you are hitting at any given moment — one, two or even three. On an electric guitar with distortion you can't just strum blindly.`,
  },
];
