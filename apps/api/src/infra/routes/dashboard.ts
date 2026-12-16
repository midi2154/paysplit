import type { Container } from '../../container.js';

export function registerDashboardRoutes(app: any, container: Container): void {
  app.get(
    '/dashboard',
    {
      preHandler: [app.authenticate],
      schema: {
        tags: ['Dashboard'],
        summary: 'Salary, allocation, wallet, onboarding and activity summary',
      },
    },
    async (request: any) => container.dashboard.summary(request.auth!.user.id),
  );
}
