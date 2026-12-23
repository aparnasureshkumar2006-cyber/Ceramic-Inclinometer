export const WORLD = {
  width: 1280,
  height: 720,
  fixedDt: 1 / 60,
  maxAccumulator: 0.1,
};

export const PHYSICS = {
  gravity: 560, // px/s^2 along tilted beam surface
  beamTiltSpeed: 1.48, // rad/s keyboard grading speed
  beamFineTiltSpeed: 0.68, // rad/s fine trim (Q/E)
  beamDamping: 8.6,
  beamMaxAngle: 0.42, // ~24 deg
  couplingStrength: 0.14, // subtle neighbor inclinometer spring feedback

  // Plumb-bob pendulum dynamics
  plumbLength: 54,
  plumbGravity: 15.5,
  plumbDamping: 3.1,
  plumbAngularCoupling: 1.45,
  plumbMaxDeflection: 0.85,

  // Ceramic vessel load dynamics
  vesselHalfWidth: 22,
  vesselHeight: 46,
  vesselRadius: 20,
  rollingFriction: 0.34,
  airDrag: 0.18,
  brakeFriction: 4.8,
  brakeDrainRate: 46, // % per second
  brakeRegenRate: 28, // % per second
  maxSpeed: 420,
  tipGravity: 7.4,
  tipDamping: 3.8,
  tipSpeedAccelCoupling: 0.0085,
  tipBeamCoupling: 1.05,
  tipWarningAngle: 0.44, // ~25 deg
  tipCriticalAngle: 0.72, // ~41 deg -> tips and shatters
  wallBounceRestitution: 0.36,
  hardImpactSpeed: 195,
  freefallGravity: 760,
  transferToleranceX: 74,
  transferToleranceY: 88,
  transferToleranceAngle: 0.56,
  goalCaptureRadius: 56,
};

export const CRACKS = {
  telegraphDuration: 1.9,
  activeDuration: 3.2,
  cooldownDuration: 2.2,
  vesselDamagePerSec: 26,
  vesselTipImpulse: 1.45,
  vesselThermalSpike: 10,
  ambientPressureRate: 1.95, // % per sec baseline in Level 2 (escalates slightly over time)
  transferVentRelief: 11, // % relief when completing a switchback transfer
  dangerThreshold: 78,
};

export const PALETTE = {
  kilnVoid: '#120c09',
  brickDeep: '#201510',
  brickMid: '#2e1e17',
  brickWarm: '#40291e',
  mortar: '#150d0a',
  archRim: '#5c3b29',
  emberDeep: '#8c2d13',
  emberGlow: '#e86f24',
  emberHot: '#ffbe66',

  stonewareLight: '#ddd1b8',
  stonewareMid: '#b9aa8f',
  celadonGlaze: '#6d9b93',
  celadonBright: '#96c5ba',
  celadonDeep: '#31544f',
  cobaltAccent: '#2f5f8f',
  cobaltLight: '#6196c8',
  oxbloodAccent: '#8e2d24',

  brassDark: '#6f4f1f',
  brassMid: '#b88836',
  brassBright: '#f1d07b',
  copper: '#b7673d',

  meniscusLiquid: '#f2a53c',
  meniscusGlow: '#ffd98a',
  crackCore: '#fff3cc',
  crackEdge: '#ff6f1f',
  crackHalo: 'rgba(210, 52, 16, 0.34)',

  safe: '#74d299',
  warn: '#f6b84c',
  danger: '#ef5340',
  text: '#f5ead6',
  textMuted: '#bba88d',
};

export const STORAGE_KEYS = {
  bestTimes: 'ceramic_inclinometer_best_times_v1',
  bestScores: 'ceramic_inclinometer_best_scores_v1',
  muted: 'ceramic_inclinometer_muted_v1',
};
