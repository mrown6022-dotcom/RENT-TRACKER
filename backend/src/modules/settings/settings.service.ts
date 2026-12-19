import type { Types } from 'mongoose';
import { logAudit } from '../../utils/audit.js';
import { ApiError } from '../../utils/ApiError.js';
import { isDuplicateKeyError } from '../../utils/mongoErrors.js';
import { assertObjectId } from '../../utils/objectId.js';
import { SettingsModel, type SettingsDocument } from './settings.model.js';
import type { UpdateSettingsInput } from './settings.schema.js';

async function loadOrCreateSettings(ownerObjectId: Types.ObjectId): Promise<SettingsDocument> {
  let settings = await SettingsModel.findOne({ ownerId: ownerObjectId });
  if (!settings) {
    try {
      settings = await SettingsModel.create({ ownerId: ownerObjectId });
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        settings = await SettingsModel.findOne({ ownerId: ownerObjectId });
      } else {
        throw error;
      }
    }
  }
  if (!settings) {
    throw new ApiError(500, 'INTERNAL_ERROR', 'Failed to load settings');
  }
  return settings;
}

export function toSettingsDto(settings: SettingsDocument) {
  const g = settings.general;
  const r = settings.rent;
  const n = settings.notifications;
  const a = settings.appearance;
  const b = settings.backup;
  return {
    id: settings._id.toString(),
    general: {
      applicationName: g.applicationName,
      currency: g.currency,
      timeZone: g.timeZone,
      dateFormat: g.dateFormat,
      locale: g.locale,
      propertyAddress: g.propertyAddress,
    },
    rent: {
      defaultDueDay: r.defaultDueDay,
      gracePeriodDays: r.gracePeriodDays,
      autoGenerateMonthlyInvoices: r.autoGenerateMonthlyInvoices,
      latePaymentTracking: r.latePaymentTracking,
      advancePaymentEnabled: r.advancePaymentEnabled,
    },
    notifications: {
      rentReminderEnabled: n.rentReminderEnabled,
      rentReminderDaysBefore: n.rentReminderDaysBefore,
      dueDateReminderEnabled: n.dueDateReminderEnabled,
      overdueReminderEnabled: n.overdueReminderEnabled,
      overdueReminderEveryDays: n.overdueReminderEveryDays,
      increaseReminderEnabled: n.increaseReminderEnabled,
      increaseReminderDaysBefore: n.increaseReminderDaysBefore,
      leaseExpiryReminderEnabled: n.leaseExpiryReminderEnabled,
      leaseExpiryDaysBefore: n.leaseExpiryDaysBefore,
      monthlySummaryEnabled: n.monthlySummaryEnabled,
      loginRequestAlerts: n.loginRequestAlerts,
      emailNotificationsEnabled: n.emailNotificationsEnabled,
      browserNotificationsEnabled: n.browserNotificationsEnabled,
    },
    appearance: {
      theme: a.theme,
      dashboardDensity: a.dashboardDensity,
    },
    backup: {
      schedule: b.schedule,
      retentionDays: b.retentionDays,
    },
    updatedAt: settings.updatedAt,
  };
}

export type SettingsDto = ReturnType<typeof toSettingsDto>;

/** True unless the owner explicitly disabled login request alerts. */
export async function areLoginRequestAlertsEnabled(
  ownerId: string | Types.ObjectId,
): Promise<boolean> {
  const settings = await SettingsModel.findOne({
    ownerId: assertObjectId(ownerId.toString(), 'Owner not found'),
  }).lean();
  return settings?.notifications?.loginRequestAlerts !== false;
}

export async function getSettings(ownerId: string): Promise<SettingsDto> {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const settings = await loadOrCreateSettings(ownerObjectId);
  return toSettingsDto(settings);
}

export async function updateSettings(
  ownerId: string,
  input: UpdateSettingsInput,
): Promise<SettingsDto> {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const settings = await loadOrCreateSettings(ownerObjectId);

  if (input.general) {
    Object.assign(settings.general, input.general);
  }
  if (input.rent) {
    Object.assign(settings.rent, input.rent);
  }
  if (input.notifications) {
    Object.assign(settings.notifications, input.notifications);
  }
  if (input.appearance) {
    Object.assign(settings.appearance, input.appearance);
  }
  if (input.backup) {
    Object.assign(settings.backup, input.backup);
  }
  await settings.save();

  const sections = Object.keys(input).filter((key) => input[key as keyof UpdateSettingsInput]);
  await logAudit(ownerObjectId, {
    action: 'settings_updated',
    entityType: 'settings',
    entityId: settings._id.toString(),
    summary: `Settings updated: ${sections.join(', ')}`,
    meta: { sections },
  });

  return toSettingsDto(settings);
}

export const settingsService = {
  getSettings,
  updateSettings,
  areLoginRequestAlertsEnabled,
};
