import { DrivePage } from './drive.page';

describe('DrivePage', () => {
  function createPage(): DrivePage {
    return Object.create(DrivePage.prototype) as DrivePage;
  }

  it('converts fresh GPS speed to km/h and hides stale readings', () => {
    const page = createPage();
    page.liveLocation = {
      latitude: 28.6,
      longitude: 77.2,
      accuracy: 5,
      speed: 15,
      altitude: null,
      observedAt: 1000,
    };
    page.now = 2000;

    expect(page.speedKph).toBe(54);

    page.now = 11001;
    expect(page.speedKph).toBeNull();
  });

  it('starts and stops monitoring from the requested toggle state', async () => {
    let isListening = false;
    const sensorDetection = jasmine.createSpyObj('sensorDetection', [
      'needsMotionPermissionPrompt',
      'startListening',
      'stopListening',
    ]);
    Object.defineProperty(sensorDetection, 'isListening', { get: () => isListening });
    sensorDetection.needsMotionPermissionPrompt.and.returnValue(false);
    sensorDetection.startListening.and.callFake(async () => { isListening = true; });
    sensorDetection.stopListening.and.callFake(async () => { isListening = false; });

    const page = createPage();
    Object.assign(page, { sensorDetection, isMonitoring: false });

    await page.toggleMonitoring(true);
    expect(sensorDetection.startListening).toHaveBeenCalledTimes(1);
    expect(page.isMonitoring).toBeTrue();

    await page.toggleMonitoring(false);
    expect(sensorDetection.stopListening).toHaveBeenCalledTimes(1);
    expect(page.isMonitoring).toBeFalse();
  });

  it('keeps monitoring off until motion permission is granted', async () => {
    const sensorDetection = jasmine.createSpyObj('sensorDetection', [
      'needsMotionPermissionPrompt',
      'startListening',
    ]);
    sensorDetection.needsMotionPermissionPrompt.and.returnValue(true);

    const page = createPage();
    Object.assign(page, { sensorDetection, isMonitoring: false, needsMotionPermission: false });

    await page.toggleMonitoring(true);
    expect(page.needsMotionPermission).toBeTrue();
    expect(page.isMonitoring).toBeFalse();
    expect(sensorDetection.startListening).not.toHaveBeenCalled();
  });
});
