# VRAKE original art

The procedural Strake S4, its taxi pod, Tidebreak streets, props, people and traffic are created in this repository. Credit Null Priority contributors, VRAKE, https://github.com/NullPriority/VRAKE. Source code is MIT. Original generated visual artwork is available under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Indicate changes when adapting the artwork.

Audio under public/sfx consists of selected ElevenLabs Sound Effects v3 recordings for VRAKE. No music or voice cloning is used. The game varies playback rate, filtering and gain at runtime. The code and visual art licenses above do not cover separate audio or font assets. Barlow and Barlow Condensed are distributed with their [OFL notice](public/Barlow-OFL.txt).

The separately supplied visual references establish design direction. Mara’s head comes from an original four-view design reconstructed locally with Hunyuan3D-2mv in ComfyUI. The fitted surface, hand-built outfit, painted colors and animated skeleton were processed in Blender and compiled to a single skinned mesh by tools/pack-mara.mjs. Only the runtime driver and selector portrait ship with the game. The reconstruction model, Blender project and source drawings are separate. Third-party dependencies retain their respective licenses.

Passenger audio uses ElevenLabs v4. Jessica plays Nori, Roger plays Kei, Sarah plays Mina, and Charlie plays Sato. The four recordings under public/riders contain separately cued clips. Their lines and timing are in src/dialogue. The original character concept sheet was made with imagegen, with the runtime faces, costume geometry, skinned bodies and animation authored in TypeScript.

Mara’s 32 replies use Apple from ElevenLabs v4. The single MP3 in public/mara-voice is indexed by passenger and exact cue in src/dialogue/mara.ts. Driver facial reactions follow the speech envelope.
