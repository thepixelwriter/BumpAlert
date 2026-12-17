import { ReportPage } from './report.page';

describe('ReportPage', () => {
  function createPage(): ReportPage {
    return Object.create(ReportPage.prototype) as ReportPage;
  }

  it('only enables publishing after sign-in, location, and stopped confirmation', () => {
    const page = createPage();
    page.currentUser = {
      id: 'user-id',
      name: 'Road Rider',
      username: 'road_rider',
      email: 'rider@example.test',
      provider: 'local',
      googleId: null,
      avatarUrl: null,
    };
    page.latitude = 28.6;
    page.longitude = 77.2;
    page.safelyStopped = true;
    page.locationSpeedKph = null;
    page.isPublishing = false;

    expect(page.canPublish).toBeTrue();

    page.locationSpeedKph = 6;
    expect(page.canPublish).toBeFalse();

    page.locationSpeedKph = 0;
    page.safelyStopped = false;
    expect(page.canPublish).toBeFalse();
  });
});
