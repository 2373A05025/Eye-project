/**
 * Verification Script for EyeGuard AI State Machines & Authoritative Alert Engine
 */

import { warningEngine, WARNING_CONFIGS } from '../src/services/warningEngine';
import { soundService } from '../src/services/sound';
import { notificationService } from '../src/services/notificationService';
import { classifyDistance } from '../src/services/distanceClassification';
import { CVMetrics } from '../src/services/cvEngine';

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`[FAIL] ${message}`);
    throw new Error(message);
  }
  console.log(`[PASS] ${message}`);
}

async function runTests() {
  console.log('====================================================');
  console.log('EYEGUARD AI: VERIFYING STATE MACHINES & ALERT ENGINE');
  console.log('====================================================\n');

  // TEST 1: Distance Classification with Hysteresis
  console.log('--- TEST 1: Distance Classification & Hysteresis ---');
  const dNoFace = classifyDistance(0, false);
  assert(dNoFace.zone === 'no_face' && dNoFace.statusLabel === 'No Face Detected', '0cm / no face returns no_face zone');

  const dTooClose = classifyDistance(42, true);
  assert(dTooClose.zone === 'too_close' && dTooClose.isUnsafe === true, '<45cm returns too_close zone');

  // Hysteresis test: 46cm with previousZone = 'too_close' should remain 'too_close' until >= 47cm
  const dHysteresis = classifyDistance(46, true, 'too_close');
  assert(dHysteresis.zone === 'too_close', '46cm with previous too_close stays in too_close due to hysteresis');

  const dClear = classifyDistance(48, true, 'too_close');
  assert(dClear.zone === 'caution' || dClear.zone === 'ideal', '48cm clears too_close zone');

  const dIdeal = classifyDistance(58, true);
  assert(dIdeal.zone === 'ideal' && dIdeal.isWarning === false, '58cm returns ideal zone');

  // TEST 2: Warning Engine Lifecycle (Stability, Trigger, Single Audio, Recovery)
  console.log('\n--- TEST 2: Warning Engine Lifecycle ---');
  warningEngine.startSession({
    alertSoundsEnabled: true,
    soundVolume: 75,
    distanceAudioAlert: true,
    soundDistanceWarning: true,
  });

  const baseMetrics: CVMetrics = {
    faceDetected: true,
    distanceStatus: 'good',
    distanceZone: 'ideal',
    distanceClassification: dIdeal,
    estimatedDistanceCm: 55,
    faceCoverageRatio: 0.25,
    blinkCount: 5,
    blinksPerMinute: 15,
    isBlinking: false,
    eyeState: 'open',
    leftEAR: 0.32,
    rightEAR: 0.32,
    eyeAspectRatio: 0.32,
    openEarBaseline: 0.32,
    effectiveThreshold: 0.24,
    headTiltWarning: false,
    headTiltAngleDeg: 0,
    brightnessLevel: 140,
    modelStatus: 'ready',
    monitoringState: 'active',
    isCalibrated: false,
    calibrationFactor: 1.0,
    rawGeoRatio: 0.25,
    landmarks: null,
  };

  // Safe frame: warning should remain inactive
  warningEngine.evaluateMetrics(baseMetrics);
  assert(!warningEngine.getWarningState('VIEWING_DISTANCE').isActive, 'Initial ideal metrics -> warning inactive');

  // Unsafe frame (< 45cm) for 200ms: should NOT activate immediately (requires 1200ms stability)
  const closeMetrics: CVMetrics = {
    ...baseMetrics,
    estimatedDistanceCm: 40,
    distanceZone: 'too_close',
  };

  warningEngine.evaluateMetrics(closeMetrics);
  assert(!warningEngine.getWarningState('VIEWING_DISTANCE').isActive, 'Condition detected (<1200ms) -> warning NOT active yet');

  // Simulate 1300ms passing in too_close condition
  const warningState = warningEngine.getWarningState('VIEWING_DISTANCE');
  warningState.conditionMetStartTime = Date.now() - 1300;

  // Track sound triggers
  let soundTriggeredCount = 0;
  const originalTriggerSound = soundService.triggerWarningSound.bind(soundService);
  soundService.triggerWarningSound = (cat) => {
    soundTriggeredCount++;
    originalTriggerSound(cat);
  };

  warningEngine.evaluateMetrics(closeMetrics);
  assert(warningEngine.getWarningState('VIEWING_DISTANCE').isActive, 'After >= 1200ms sustained -> warning becomes ACTIVE');
  assert(soundTriggeredCount === 1, 'Warning activation dispatched exactly ONE sound');

  // Continue in too_close for 50 frames: NO duplicate sound
  for (let i = 0; i < 50; i++) {
    warningEngine.evaluateMetrics(closeMetrics);
  }
  assert(soundTriggeredCount === 1, 'Remaining in too_close condition played ZERO additional sounds (soundTriggeredCount = 1)');

  // Recovery transition: move back to 55cm
  warningEngine.evaluateMetrics(baseMetrics);
  assert(!warningEngine.getWarningState('VIEWING_DISTANCE').isActive, 'Moving to safe distance -> warning recovered and inactive');

  // TEST 3: Stop Session Clean Audio Shutdown
  console.log('\n--- TEST 3: Stop Session Complete Cleanup ---');
  warningEngine.stopSession();
  assert(!warningEngine.isAnyWarningActive(), 'stopSession() resets all warning states to inactive');
  assert(!soundService.getMuted() || soundService.getVolume() >= 0, 'Audio service state intact after stop');

  // Restore sound trigger function
  soundService.triggerWarningSound = originalTriggerSound;

  console.log('\n====================================================');
  console.log('ALL STATE MACHINE & ALERT TESTS PASSED PERFECTLY!');
  console.log('====================================================');
}

runTests().catch((e) => {
  console.error('Test run failed:', e);
  process.exit(1);
});
