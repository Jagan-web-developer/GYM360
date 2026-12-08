import { bootRoleDashboard } from '../components/app-shell.js';
import { renderSuperAdmin } from './super-admin.js';
import { renderBranches, renderGymOverview } from './gym-admin.js';
import { renderMembers, renderMemberships } from './members.js';
import { renderAttendance } from './attendance.js';
import { renderCRM } from './crm.js';
import { renderAssessmentsModule, renderDietModule, renderTrainersModule, renderWorkoutsModule } from './fitness.js';
import { renderCommercePOS, renderEquipment, renderInventory, renderLockers, renderServicesAndBookings } from './commerce-services.js';
import { renderFinance, renderStaffAndPayroll } from './finance.js';
import { renderAISuite, renderCommunications, renderReports } from './ai-comms-reports.js';
import { renderMemberPortal } from './member-portal.js';

export function launchPortal({ requiredRole, roleTitleKey, navItems }) {
  bootRoleDashboard({
    requiredRole, roleTitleKey, navItems,
    renderView: (ctx) => {
      if (requiredRole === 'super_admin') {
        if (['overview', 'gyms', 'saas_plans', 'audit'].includes(ctx.page)) return renderSuperAdmin(ctx);
        if (ctx.page === 'comms') return renderCommunications(ctx);
        if (ctx.page === 'reports') return renderReports(ctx);
        return renderSuperAdmin({ ...ctx, page: 'overview' });
      }
      if (requiredRole === 'member') {
        if (['overview', 'my_card', 'my_workouts', 'my_diet', 'my_progress', 'my_bookings', 'my_orders'].includes(ctx.page)) return renderMemberPortal(ctx);
        if (ctx.page === 'ai') return renderAISuite(ctx);
        if (ctx.page === 'comms') return renderCommunications(ctx);
        return renderMemberPortal({ ...ctx, page: 'overview' });
      }
      switch (ctx.page) {
        case 'overview': return renderGymOverview(ctx);
        case 'branches': return renderBranches(ctx);
        case 'members': return renderMembers(ctx);
        case 'memberships': return renderMemberships(ctx);
        case 'attendance': return renderAttendance(ctx);
        case 'crm': return renderCRM(ctx);
        case 'trainers': return renderTrainersModule(ctx);
        case 'workouts': return renderWorkoutsModule(ctx);
        case 'diet': return renderDietModule(ctx);
        case 'assessments': return renderAssessmentsModule(ctx);
        case 'commerce': return renderCommercePOS(ctx);
        case 'inventory': return renderInventory(ctx);
        case 'services': return renderServicesAndBookings({ ...ctx, mode: 'both' });
        case 'bookings': return renderServicesAndBookings({ ...ctx, mode: 'bookings' });
        case 'equipment': return renderEquipment(ctx);
        case 'lockers': return renderLockers(ctx);
        case 'finance': return renderFinance(ctx);
        case 'payroll': return renderStaffAndPayroll(ctx);
        case 'comms': return renderCommunications(ctx);
        case 'ai': return renderAISuite(ctx);
        case 'reports': return renderReports(ctx);
        default: return renderGymOverview(ctx);
      }
    }
  });
}
