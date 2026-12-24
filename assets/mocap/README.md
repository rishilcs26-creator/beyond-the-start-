# AURORA motion-capture assets

Place the supplied Mixamo FBX files in this folder with these exact names:

- Football_Quarterback_mixamo.fbx
- Baseball_Batter_mixamo.fbx
- Baseball_Pitcher_mixamo.fbx
- Tennis_mixamo.fbx
- Soccer_Passing_mixamo.fbx
- Golf_mixamo.fbx
- Soccer_PenaltyKick_mixamo.fbx
- ShadowBoxing_mixamo.fbx
- BigFrontKick_mixamo.fbx

The game loads these files on demand through Three.js FBXLoader when the player opens the Recreation Deck's Holo-Training simulator and chooses a clip. Only one FBX model is active at a time; its first embedded animation is looped through an AnimationMixer. The existing unrigged crew models are not automatically retargeted by these files, so the first integration uses the clips as full-body holographic training projections.

The original upload's READ_ME_FIRST file points to the Rokoko Motion tutorial at https://www.youtube.com/rokokomotion for pack-specific usage guidance. Check the asset provider's terms before redistributing these files publicly.
