import type { Area } from '../farm/FarmProvider'
import type { DictKey } from './i18n'

export interface NavItem { to: string; label: DictKey; emoji: string; ownerOnly?: boolean; adminOnly?: boolean; area?: Area }
export interface NavGroup { title: DictKey; items: NavItem[] }

/**
 * Every screen, grouped. The phone Menu shows these groups as tiles; on a computer they are the side menu.
 * ownerOnly: money screens (workers never see them). area: hidden when the owner switched it off for a worker.
 */
export const NAV_GROUPS: NavGroup[] = [
  { title: 'nav_g_farm', items: [
    { to: '/', label: 'navHome', emoji: '🏠' },
    { to: '/tasks', label: 'tk_title', emoji: '📅' },
    { to: '/map', label: 'navMap', emoji: '🗺️', area: 'map' },
    { to: '/water', label: 'area_water', emoji: '💧', area: 'water' },
    { to: '/plant-check/history', label: 'pc_menu', emoji: '🔍', area: 'fields' },
    { to: '/land', label: 'nav_fields', emoji: '🌾', area: 'fields' },
    { to: '/rain', label: 'rainTitle', emoji: '🌧️', area: 'rain' },
    { to: '/weather', label: 'weather', emoji: '⛅', area: 'weather' },
    { to: '/outlook', label: 'ol_title', emoji: '🔮', area: 'outlook' },
  ] },
  { title: 'nav_g_animals', items: [
    { to: '/livestock', label: 'navAnimals', emoji: '🐑', area: 'animals' },
    { to: '/grazing', label: 'menuGrazing', emoji: '🌿', area: 'grazing' },
  ] },
  { title: 'nav_g_money', items: [
    { to: '/sales', label: 'menuSales', emoji: '🧾', ownerOnly: true },
    { to: '/payroll', label: 'pay_title', emoji: '💵', ownerOnly: true },
    { to: '/bank', label: 'bank_title', emoji: '🏦', ownerOnly: true },
    { to: '/budget', label: 'bud_title', emoji: '📒', ownerOnly: true },
    { to: '/reports', label: 'menuReports', emoji: '📊', ownerOnly: true },
    { to: '/tax', label: 'tax_title', emoji: '🧮', ownerOnly: true },
    { to: '/export', label: 'exp_title', emoji: '📤', ownerOnly: true },
  ] },
  { title: 'nav_g_people', items: [
    { to: '/team', label: 'teamTitle', emoji: '👷', area: 'team' },
    { to: '/chat', label: 'chatTitle', emoji: '💬', area: 'chat' },
  ] },
  { title: 'nav_g_more', items: [
    { to: '/inventory', label: 'menuInventory', emoji: '📦', area: 'inventory' },
    { to: '/vehicles', label: 'vehiclesTitle', emoji: '🚜', area: 'vehicles' },
    { to: '/pins', label: 'pinsTitle', emoji: '📍', area: 'pins' },
    { to: '/feedback', label: 'fb_menu', emoji: '💡', adminOnly: true },
    { to: '/settings', label: 'navSettings', emoji: '⚙️' },
    { to: '/help', label: 'help_title', emoji: '📖' },
  ] },
]

/** The groups with only the screens this person may see; empty groups are left out. */
export function visibleGroups(o: { isOwner: boolean; isAdmin: boolean; sees: (a: Area) => boolean; skip?: string[] }): NavGroup[] {
  return NAV_GROUPS
    .map((g) => ({ ...g, items: g.items.filter((i) => (!i.ownerOnly || o.isOwner) && (!i.adminOnly || o.isAdmin) && (!i.area || o.sees(i.area)) && !o.skip?.includes(i.to)) }))
    .filter((g) => g.items.length > 0)
}
