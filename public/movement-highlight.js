// Positions in the 660 × 724 art viewBox. Keep the light on the joint or limb
// that moves; the chair and wall are intentionally outside these regions.
export const MOVING_PARTS = {
  seated_march: [[330, 540, 70, 90]],
  ankle_stretch: [[330, 635, 90, 60]],
  mini_squats: [[250, 525, 100, 100]],
  calf_raises: [[240, 660, 95, 58]],
  wall_press_ups: [[365, 270, 90, 115]],
  side_bend: [[320, 310, 110, 130]],
  neck_turn: [[330, 125, 75, 75]],
  body_twist: [[330, 270, 125, 105]],
  seated_arm_raise: [[220, 330, 85, 105], [440, 330, 85, 105]],
  chest_stretch: [[215, 315, 95, 105], [445, 315, 95, 105]],
  shoulder_roll: [[240, 150, 65, 65], [420, 150, 65, 65]],
  shoulder_blade_squeeze: [[325, 195, 100, 75]],
  elbow_bend: [[255, 365, 70, 85], [405, 365, 70, 85]],
  wrist_turn: [[255, 375, 65, 65], [405, 375, 65, 65]],
  hand_open_close: [[255, 385, 65, 65], [405, 385, 65, 65]],
  seated_knee_extension: [[350, 570, 105, 85]],
  seated_heel_raise: [[350, 655, 105, 55]],
  seated_toe_raise: [[350, 655, 105, 55]],
  seated_side_bend: [[330, 315, 115, 130]],
  neck_tilt: [[330, 130, 75, 75]],
  supported_march: [[330, 535, 100, 95]],
  standing_hip_abduction: [[445, 605, 100, 95]],
  standing_hip_extension: [[205, 585, 105, 90]],
  standing_knee_bend: [[205, 580, 105, 90]],
  standing_neck_turn: [[330, 130, 75, 75]],
};

export function movingParts(id, pose) {
  if (id === 'supported_march') return pose === 1 ? [[445, 480, 85, 105]] : pose === 3 ? [[205, 480, 85, 105]] : [];
  if (id === 'seated_march') return pose === 1 ? [[405, 500, 75, 110]] : pose === 3 ? [[255, 500, 75, 110]] : [];
  if (id === 'standing_hip_abduction' && pose === 0) return [];
  return MOVING_PARTS[id] ?? [];
}
