import cron from 'node-cron';
import type { ScheduledTask } from 'node-cron';
import { OwnerModel } from '../modules/auth/owner.model.js';
import { applyDueIncreases } from '../modules/increases/increase.service.js';
import { createNotification } from '../modules/notifications/notification.service.js';
import { listInvoices } from '../modules/rent/rent.service.js';
import { TenancyModel } from '../modules/tenancies/tenancy.model.js';
import { settingsService } from '../modules/settings/settings.service.js';
import { currentMonthKarachi, dateOnlyKarachi, daysUntil } from '../utils/dates.js';
import { formatPKR } from '../utils/format.js';

let cronJobs: ScheduledTask[] = [];

function scheduleJobs(): void {
  console.log('[cron] Scheduling daily jobs...');

  const dailyJob = cron.schedule('0 7 * * *', async () => {
    console.log('[cron] Daily job started at', new Date().toISOString());
    try {
      await runDailyChecks();
    } catch (error) {
      console.error('[cron] Daily job failed:', error);
    }
  }, { timezone: 'Asia/Karachi' });

  cronJobs.push(dailyJob);

  console.log('[cron] Daily job scheduled for 07:00 Asia/Karachi');
}

async function runDailyChecks(): Promise<void> {
  const owners = await OwnerModel.find({}).lean();
  for (const owner of owners) {
    try {
      await processOwnerDaily(owner._id.toString());
    } catch (error) {
      console.error(`[cron] Failed for owner ${owner._id}:`, error);
    }
  }
}

async function processOwnerDaily(ownerId: string): Promise<void> {
  const settings = await settingsService.getSettings(ownerId);
  const todayStr = dateOnlyKarachi();
  const today = new Date(todayStr);
  const currentMonth = currentMonthKarachi();

  await generateInvoicesIfEnabled(ownerId, settings, currentMonth);

  await checkRentReminders(ownerId, settings, today, currentMonth);
  await checkOverdueReminders(ownerId, settings, today, currentMonth);
  await checkRentIncreaseReminders(ownerId, settings, today);
  await checkLeaseExpiryReminders(ownerId, settings, today);
  await applyAutomaticRentIncreases(ownerId);
}

async function generateInvoicesIfEnabled(
  ownerId: string,
  settings: Awaited<ReturnType<typeof settingsService.getSettings>>,
  month: string,
): Promise<void> {
  if (settings.rent.autoGenerateMonthlyInvoices) {
    try {
      await listInvoices(ownerId, { month });
    } catch (error) {
      console.error(`[cron] Failed to generate invoices for ${ownerId}:`, error);
    }
  }
}

async function checkRentReminders(
  ownerId: string,
  settings: Awaited<ReturnType<typeof settingsService.getSettings>>,
  today: Date,
  currentMonth: string,
): Promise<void> {
  if (!settings.notifications.rentReminderEnabled) return;

  const daysBefore = settings.notifications.rentReminderDaysBefore;
  if (daysBefore <= 0) return;

  const { invoices } = await listInvoices(ownerId, { month: currentMonth });

  for (const invoice of invoices) {
    if (invoice.status === 'paid') continue;

    const dueDate = new Date(invoice.dueDate);
    const diffDays = daysUntil(today, dueDate);

    if (diffDays === daysBefore) {
      await createNotification(ownerId, {
        type: 'rent_reminder',
        title: `Rent due in ${daysBefore} day${daysBefore === 1 ? '' : 's'}`,
        message: `${invoice.tenantName} (${invoice.unitName}) - ${formatPKR(invoice.expectedPaisa)} due on ${dueDate.toLocaleDateString('en-GB')}`,
        link: `/rent?month=${currentMonth}`,
        dedupeKey: `rent_reminder_${invoice.id}_${currentMonth}`,
      });
    }
  }
}

async function checkOverdueReminders(
  ownerId: string,
  settings: Awaited<ReturnType<typeof settingsService.getSettings>>,
  today: Date,
  currentMonth: string,
): Promise<void> {
  if (!settings.notifications.overdueReminderEnabled) return;

  const everyDays = settings.notifications.overdueReminderEveryDays;
  if (everyDays <= 0) return;

  const { invoices } = await listInvoices(ownerId, { month: currentMonth });

  for (const invoice of invoices) {
    if (invoice.status === 'paid') continue;

    const dueDate = new Date(invoice.dueDate);
    if (dueDate > today) continue;

    const overdueDays = daysUntil(dueDate, today);
    if (overdueDays % everyDays === 0) {
      await createNotification(ownerId, {
        type: 'rent_overdue',
        title: `Rent overdue by ${overdueDays} day${overdueDays === 1 ? '' : 's'}`,
        message: `${invoice.tenantName} (${invoice.unitName}) - ${formatPKR(invoice.balancePaisa)} outstanding`,
        link: `/rent?month=${currentMonth}`,
        dedupeKey: `overdue_${invoice.id}_${overdueDays}`,
      });
    }
  }
}

async function checkRentIncreaseReminders(
  ownerId: string,
  settings: Awaited<ReturnType<typeof settingsService.getSettings>>,
  today: Date,
): Promise<void> {
  if (!settings.notifications.increaseReminderEnabled) return;

  const daysBefore = settings.notifications.increaseReminderDaysBefore;
  if (daysBefore <= 0) return;

  const tenancies = await TenancyModel.find({ ownerId, status: 'active' })
    .populate('tenantId', 'fullName phone')
    .populate('unitId', 'name unitNumber')
    .lean();

  for (const tenancy of tenancies) {
    const policy = await import('../modules/increases/rentIncreasePolicy.model.js').then((m) =>
      m.RentIncreasePolicyModel.findOne({ tenancyId: tenancy._id, enabled: true }).lean(),
    );

    if (!policy || !policy.nextEffectiveDate) continue;

    const nextDate = new Date(policy.nextEffectiveDate);
    const diffDays = daysUntil(today, nextDate);

    if (diffDays === daysBefore) {
      const tenantName = (tenancy.tenantId as { fullName?: string } | undefined)?.fullName ?? 'Unknown';
      const unitName = (tenancy.unitId as { name?: string } | undefined)?.name ?? 'Unknown';

      await createNotification(ownerId, {
        type: 'rent_increase',
        title: `Rent increase in ${daysBefore} day${daysBefore === 1 ? '' : 's'}`,
        message: `${tenantName} (${unitName}) - increase applies on ${nextDate.toLocaleDateString('en-GB')}`,
        link: '/rent-increases',
        dedupeKey: `increase_reminder_${policy._id}_${daysBefore}`,
      });
    }
  }
}

async function checkLeaseExpiryReminders(
  ownerId: string,
  settings: Awaited<ReturnType<typeof settingsService.getSettings>>,
  today: Date,
): Promise<void> {
  if (!settings.notifications.leaseExpiryReminderEnabled) return;

  const daysBefore = settings.notifications.leaseExpiryDaysBefore;
  if (daysBefore <= 0) return;

  const tenancies = await TenancyModel.find({
    ownerId,
    status: 'active',
    leaseEndDate: { $ne: null },
  })
    .populate('tenantId', 'fullName phone')
    .populate('unitId', 'name unitNumber')
    .lean();

  for (const tenancy of tenancies) {
    const leaseEnd = tenancy.leaseEndDate ? new Date(tenancy.leaseEndDate) : null;
    if (!leaseEnd) continue;

    const diffDays = daysUntil(today, leaseEnd);

    if (diffDays === daysBefore) {
      const tenantName = (tenancy.tenantId as { fullName?: string } | undefined)?.fullName ?? 'Unknown';
      const unitName = (tenancy.unitId as { name?: string } | undefined)?.name ?? 'Unknown';

      await createNotification(ownerId, {
        type: 'lease_expiry',
        title: `Lease expires in ${daysBefore} day${daysBefore === 1 ? '' : 's'}`,
        message: `${tenantName} (${unitName}) - lease ends on ${leaseEnd.toLocaleDateString('en-GB')}`,
        link: '/tenants',
        dedupeKey: `lease_expiry_${tenancy._id}_${daysBefore}`,
      });
    }
  }
}

async function applyAutomaticRentIncreases(ownerId: string): Promise<void> {
  try {
    const result = await applyDueIncreases(ownerId);
    if (result.applied > 0) {
      await createNotification(ownerId, {
        type: 'rent_increase',
        title: 'Automatic rent increases applied',
        message: `${result.applied} tenancy${result.applied === 1 ? '' : 'ies'} updated`,
        link: '/rent-increases',
        dedupeKey: `auto_increase_applied_${ownerId}_${currentMonthKarachi()}`,
      });
    }
  } catch (error) {
    console.error(`[cron] Failed to apply automatic increases for ${ownerId}:`, error);
  }
}

export async function startCronJobs(): Promise<void> {
  scheduleJobs();
}

export function stopCronJobs(): void {
  for (const job of cronJobs) {
    job.stop();
  }
  cronJobs = [];
}

export async function runManualDailyCheck(ownerId: string): Promise<void> {
  await processOwnerDaily(ownerId);
}

export { cronJobs };