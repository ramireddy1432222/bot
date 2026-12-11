import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { BackHandler, Dimensions, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { type AndroidSymbol, type SFSymbol, SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import CapabilitiesPage from '@/components/capabilities/capabilities-page';
import DocumentSpacePage from '@/components/document-space/document-space-page';
import KpisPage from '@/components/kpi/kpis-page';
import ReferralRewardsPage from '@/components/referrals/referral-rewards-page';
import {
  fmtCoins,
  fmtINR,
  useAdminDepartmentSwitcher,
  useAdminProfile,
  useOrgResources,
  useWallet,
} from '@/lib/admin-session';
import { isDocIntelEnabled } from '@/lib/doc-intel/api';
import { leave } from '@/lib/leave-guard';
import { type Organization, logout, setCurrentOrg, setTenantId, switchTenant, useAuth } from '@/lib/session';

/* ─── design tokens ─────────────────────────────────────────── */
const BP_NAVY = '#0a1628';
const BP_PRIMARY = '#185FA5';
const BP_ACCENT = '#378ADD';
const TOP_H = 52;
/** Height of the second header row (organization + wallet). */
const SUB_H = 46;

/* ─── icons ──────────────────────────────────────────────────── */
type IconName = { ios: SFSymbol; android: AndroidSymbol; web: AndroidSymbol };
const icon = (ios: SFSymbol, material: AndroidSymbol): IconName => ({
  ios,
  android: material,
  web: material,
});

const ICONS = {
  home: icon('house', 'home'),
  more: icon('square.grid.2x2', 'grid_view'),
  chevronRight: icon('chevron.right', 'chevron_right'),
  chevronDown: icon('chevron.down', 'keyboard_arrow_down'),
  back: icon('chevron.left', 'arrow_back_ios_new'),
  gift: icon('gift', 'card_giftcard'),
  help: icon('questionmark.circle', 'help'),
  settings: icon('gearshape', 'settings'),
  logout: icon('rectangle.portrait.and.arrow.right', 'logout'),
  bell: icon('bell', 'notifications'),
  wallet: icon('creditcard', 'account_balance_wallet'),
  fallback: icon('building.2', 'domain'),
  departments: icon('point.3.connected.trianglepath.dotted', 'account_tree'),
};

/* ─── module metadata ────────────────────────────────────────── */
type ModuleMeta = {
  icon: IconName;
  accent: string;
  navLabel: string;
  gridLabel?: string;
  desc: string;
};

const MODULE_METADATA: Record<string, ModuleMeta> = {
  'organization-profile': { icon: icon('building.2', 'domain'), accent: '#dc2626', navLabel: 'Org', desc: 'Update organization profile and settings' },
  'agent-assignment': { icon: icon('lock.shield', 'security'), accent: '#7c3aed', navLabel: 'Access', desc: 'Manage user access and permissions' },
  billing: { icon: icon('creditcard', 'payment'), accent: '#16a34a', navLabel: 'Billing', desc: 'View and manage billing information' },
  subscription: { icon: icon('arrow.triangle.2.circlepath', 'autorenew'), accent: '#0f766e', navLabel: 'Subscription', desc: 'Configure, assign and renew your agents' },
  roles: { icon: icon('person.text.rectangle', 'badge'), accent: '#ea580c', navLabel: 'Roles', desc: 'Manage roles with department mapping' },
  departments: { icon: icon('point.3.connected.trianglepath.dotted', 'account_tree'), accent: '#0891b2', navLabel: 'Depts', desc: 'Configure departments and reporting lines' },
  capabilities: { icon: icon('puzzlepiece.extension.fill', 'extension'), accent: '#16a34a', navLabel: 'Caps', desc: 'Features and capability groups' },
  routines: { icon: icon('calendar.badge.clock', 'event_repeat'), accent: '#0891b2', navLabel: 'Routines', gridLabel: 'Routines / Standard Operations', desc: 'Recurring tasks with frequency and schedule for agents' },
  processes: { icon: icon('flowchart', 'lan'), accent: '#0d9488', navLabel: 'Processes', desc: 'Link standard operations in order, so each finished step starts the next' },
  'kpi-templates': { icon: icon('scope', 'track_changes'), accent: '#185FA5', navLabel: 'KPIs', desc: 'Manage KPI templates, benchmarks, and target definitions' },
  'transaction-registers': { icon: icon('square.stack.3d.up', 'stacks'), accent: '#0277bd', navLabel: 'Registers', desc: 'Manage transaction registers and schemas for data tracking' },
  'agent-configuration': { icon: icon('cpu', 'smart_toy'), accent: '#185FA5', navLabel: 'Config', desc: 'Configure agent roles, departments, routines and capabilities' },
  templates: { icon: icon('doc.text', 'description'), accent: '#2563eb', navLabel: 'Templates', gridLabel: 'Template Document', desc: "Upload and manage your organization's template files" },
  'help-support': { icon: icon('headphones', 'support_agent'), accent: '#db2777', navLabel: 'Help', gridLabel: 'Help & Support', desc: 'Raise a support ticket and track its progress' },
  'document-space': { icon: icon('doc.richtext', 'article'), accent: '#4f46e5', navLabel: 'Doc Space', gridLabel: 'Document Space', desc: 'Document style and template approvals' },
  'referral-rewards': { icon: icon('gift', 'card_giftcard'), accent: '#d97706', navLabel: 'Referrals', desc: 'Invite others and earn rewards' },
};

const FALLBACK_COLORS = ['#2563eb', '#0891b2', '#7c3aed', '#16a34a', '#ea580c', '#0f766e', '#dc2626'];

/** Number of modules shown directly in the bottom nav (the rest go in "More"). */
const BOTTOM_NAV_VISIBLE = 4;

type AdminModule = { _id: string; moduleName: string };

const ALL_MODULES: AdminModule[] = [
  { _id: 'local-org-profile', moduleName: 'Organization Profile' },
  { _id: 'local-departments', moduleName: 'Departments' },
  { _id: 'local-routines', moduleName: 'Routines' },
  { _id: 'local-processes', moduleName: 'Processes' },
  { _id: 'local-kpi-templates', moduleName: 'KPI Templates' },
  { _id: 'local-transaction-registers', moduleName: 'Transaction Registers' },
  { _id: 'local-roles', moduleName: 'Roles' },
  { _id: 'local-capabilities', moduleName: 'Capabilities' },
  { _id: 'local-document-space', moduleName: 'Document Space' },
  { _id: 'local-billing', moduleName: 'Billing' },
  { _id: 'local-subscription', moduleName: 'Subscription' },
  { _id: 'local-referral-rewards', moduleName: 'Referral Rewards' },
  { _id: 'local-help-support', moduleName: 'Help & Support' },
];

/** Old or alternate module paths, sent on to where they live now. */
const REDIRECTS: Record<string, { module: string; tab?: string }> = {
  'agent-assignment': { module: 'subscription', tab: 'assign' },
  'agent-configuration': { module: 'subscription', tab: 'configure' },
  renewal: { module: 'subscription' },
  usage: { module: 'settings', tab: 'usage' },
  'transcation-registers': { module: 'transaction-registers' },
  'document-standards': { module: 'document-space' },
};

// The Document Space module is always listed. Its review bell in the top bar
// shows when the build sets EXPO_PUBLIC_DOC_INTEL_ENABLED=true (isDocIntelEnabled).

/* ─── helpers ────────────────────────────────────────────────── */
const moduleNameToPath = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

const getGreeting = () => {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
};

const moduleMeta = (module: AdminModule, index = 0) => {
  const meta = MODULE_METADATA[moduleNameToPath(module.moduleName)];
  return {
    icon: meta?.icon ?? ICONS.fallback,
    accent: meta?.accent ?? FALLBACK_COLORS[index % FALLBACK_COLORS.length],
    navLabel: meta?.navLabel ?? module.moduleName.split(' ')[0],
    label: meta?.gridLabel ?? module.moduleName,
    desc: meta?.desc ?? `Manage ${module.moduleName}`,
  };
};

/**
 * Switches the module shown on this page; '' is the home grid. Goes through the
 * leave guard, so a page with unsaved changes can ask first.
 */
const goTo = (module: string, tab?: string) => leave(() => router.setParams({ module: module || undefined, tab }));

const noopSubscribe = () => () => {};
const subscribeToWindow = (onChange: () => void) => {
  const sub = Dimensions.addEventListener('change', onChange);
  return () => sub.remove();
};

/**
 * Phones (< 600px, MUI's `sm`). The web server render assumes desktop, so the
 * first browser paint matches it; phones re-render right after.
 */
function useIsMobile() {
  return useSyncExternalStore(
    subscribeToWindow,
    () => Dimensions.get('window').width < 600,
    () => false,
  );
}

/** Time-based greeting; the server render uses a neutral one so hydration matches. */
function useGreeting() {
  return useSyncExternalStore(noopSubscribe, getGreeting, () => 'Welcome');
}

/* ─── session data ──────────────────────────────────────────── */
/**
 * Everything in the top bar comes from the backend: organizations from the
 * login session (lib/session.ts); profile, org details, wallet and the
 * department list from lib/admin-session.ts.
 */
function useAdminSession(currentPage: string) {
  const { listOfOrganizations, currentOrg, tenantId } = useAuth();
  const orgId = tenantId || currentOrg?._id || '';
  // Bumped when the Department dropdown changes, so the open page remounts and reloads.
  const [departmentKey, setDepartmentKey] = useState(0);

  const { data: profile, refetch: refetchProfile } = useAdminProfile(orgId);
  // The profile only changes in Settings, so reload it when leaving there.
  const prevPageRef = useRef(currentPage);
  useEffect(() => {
    const leftSettings = prevPageRef.current === 'settings' && currentPage !== 'settings';
    prevPageRef.current = currentPage;
    if (leftSettings) refetchProfile();
  }, [currentPage, refetchProfile]);

  useOrgResources(orgId);
  const wallet = useWallet(orgId);
  const departments = useAdminDepartmentSwitcher(orgId, () => setDepartmentKey((k) => k + 1));

  return {
    profile,
    organizations: listOfOrganizations,
    currentOrg,
    departments,
    departmentKey,
    wallet,
    logout,
  };
}

/* ─── Widget tile ─────────────────────────────────────────────── */
function AdminWidget({
  label,
  iconName,
  accent,
  desc,
  onPress,
  compact,
}: {
  label: string;
  iconName: IconName;
  accent: string;
  desc: string;
  onPress: () => void;
  compact: boolean;
}) {
  const [hovered, setHovered] = useState(false);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Open ${label}`}
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      className={`admin-tile ${compact ? 'admin-tile-compact' : ''}`}
      style={
        hovered
          ? {
              borderColor: `${accent}99`,
              boxShadow: `0 12px 32px ${accent}26`,
              transform: [{ translateY: -3 }],
            }
          : undefined
      }>
      <View className="admin-tile-corner" style={{ backgroundColor: accent }} pointerEvents="none" />

      <View
        className={`admin-tile-icon ${compact ? 'admin-tile-icon-compact' : ''}`}
        style={{ backgroundColor: accent }}>
        <SymbolView name={iconName} size={compact ? 20 : 26} tintColor="#fff" />
      </View>

      <View className="mt-3">
        <Text className={`admin-tile-title ${compact ? 'admin-tile-title-compact' : ''}`}>{label}</Text>
        <Text
          numberOfLines={2}
          className={`admin-tile-desc ${compact ? 'admin-tile-desc-compact' : ''}`}>
          {desc}
        </Text>
      </View>

      <View className="admin-tile-open">
        <Text className={`font-bold ${compact ? 'text-[11px]' : 'text-[13px]'}`} style={{ color: accent }}>
          Open
        </Text>
        <SymbolView name={ICONS.chevronRight} size={compact ? 13 : 16} tintColor={accent} />
      </View>
    </Pressable>
  );
}

/* ─── Home widget grid ────────────────────────────────────────── */
function HomeDashboard({
  moduleList,
  orgName,
  userName,
  isMobile,
}: {
  moduleList: AdminModule[];
  orgName: string;
  userName?: string;
  isMobile: boolean;
}) {
  const greeting = useGreeting();

  return (
    <View>
      {/* Greeting banner */}
      <View className="mb-5">
        <Text
          className={`font-bold text-[#16223f] ${isMobile ? 'text-[16px] leading-[21px]' : 'text-[18px] leading-[23px]'}`}>
          {greeting}
          {userName ? `, ${userName}` : ''}
        </Text>
        <Text className={`mt-0.5 text-[#64748b] ${isMobile ? 'text-[12px]' : 'text-[13px]'}`}>
          Here&apos;s your admin panel — {orgName || 'select a section below to get started'}.
        </Text>
      </View>

      <View className={`flex-row flex-wrap ${isMobile ? '-m-1.5' : '-m-2.5'}`}>
        {moduleList.map((module, index) => {
          const meta = moduleMeta(module, index);
          return (
            <View key={module._id} className={isMobile ? 'w-1/2 p-1.5' : 'w-1/4 p-2.5'}>
              <AdminWidget
                label={meta.label}
                iconName={meta.icon}
                accent={meta.accent}
                desc={meta.desc}
                compact={isMobile}
                onPress={() => goTo(moduleNameToPath(module.moduleName))}
              />
            </View>
          );
        })}
      </View>
    </View>
  );
}

/* ─── Bottom nav tab ──────────────────────────────────────────── */
function BottomNavTab({
  iconName,
  label,
  active,
  accent = BP_PRIMARY,
  onPress,
}: {
  iconName: IconName;
  label: string;
  active: boolean;
  accent?: string;
  onPress: () => void;
}) {
  const color = active ? accent : '#94a3b8';
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={label}
      onPress={onPress}
      className="bottom-nav-tab">
      <View className="bottom-nav-icon" style={{ backgroundColor: active ? `${accent}18` : 'transparent' }}>
        <SymbolView name={iconName} size={19} tintColor={color} />
      </View>
      <Text
        numberOfLines={1}
        className={`bottom-nav-label ${active ? 'font-bold' : 'font-medium'}`}
        style={{ color }}>
        {label}
      </Text>
    </Pressable>
  );
}

/* ─── Mobile bottom navigation ────────────────────────────────── */
function MobileBottomNav({ currentPage, moduleList }: { currentPage: string; moduleList: AdminModule[] }) {
  const [moreOpen, setMoreOpen] = useState(false);
  const insets = useSafeAreaInsets();

  const visibleModules = moduleList.slice(0, BOTTOM_NAV_VISIBLE);
  const hiddenModules = moduleList.slice(BOTTOM_NAV_VISIBLE);
  const hasMore = hiddenModules.length > 0;
  const moreActive = hiddenModules.some((m) => moduleNameToPath(m.moduleName) === currentPage);

  const go = (key: string) => {
    setMoreOpen(false);
    goTo(key);
  };

  return (
    <>
      {/* Bottom bar */}
      <View className="bottom-nav" style={{ paddingBottom: insets.bottom }}>
        <BottomNavTab iconName={ICONS.home} label="Home" active={currentPage === ''} onPress={() => go('')} />

        {visibleModules.map((module) => {
          const meta = moduleMeta(module);
          const key = moduleNameToPath(module.moduleName);
          return (
            <BottomNavTab
              key={module._id}
              iconName={meta.icon}
              label={meta.navLabel}
              active={currentPage === key}
              accent={MODULE_METADATA[key]?.accent ?? BP_PRIMARY}
              onPress={() => go(key)}
            />
          );
        })}

        {hasMore && (
          <BottomNavTab
            iconName={ICONS.more}
            label="More"
            active={moreActive || moreOpen}
            onPress={() => setMoreOpen(true)}
          />
        )}
      </View>

      {/* "More" bottom sheet */}
      <Modal visible={moreOpen} transparent animationType="slide" onRequestClose={() => setMoreOpen(false)}>
        <Pressable
          accessibilityLabel="Close"
          className="sheet-backdrop"
          onPress={() => setMoreOpen(false)}
        />
        <View
          className="rounded-t-[20px] bg-white px-4 pt-4"
          style={{ paddingBottom: 40 + insets.bottom }}>
          {/* drag handle */}
          <View className="mx-auto mb-5 h-1 w-10 rounded-full bg-[#e2e8f0]" />
          <Text className="mb-4 text-[16px] font-extrabold text-[#16223f]">More</Text>

          <View className="-m-1.5 flex-row flex-wrap">
            {hiddenModules.map((module, index) => {
              const meta = moduleMeta(module, index);
              const key = moduleNameToPath(module.moduleName);
              const active = currentPage === key;
              return (
                <View key={module._id} className="w-1/4 p-1.5">
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => go(key)}
                    className="items-center gap-2 rounded-[10px] border-[1.5px] px-1 py-3"
                    style={{
                      backgroundColor: active ? `${meta.accent}15` : '#f8fafc',
                      borderColor: active ? `${meta.accent}50` : 'transparent',
                    }}>
                    <View
                      className="h-11 w-11 items-center justify-center rounded-[10px]"
                      style={{ backgroundColor: meta.accent }}>
                      <SymbolView name={meta.icon} size={22} tintColor="#fff" />
                    </View>
                    <Text className="text-center text-[11px] font-semibold leading-[14px] text-[#334155]">
                      {module.moduleName}
                    </Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        </View>
      </Modal>
    </>
  );
}

/* ─── Top bar pieces ──────────────────────────────────────────── */
function TopBarIconButton({
  iconName,
  label,
  compact,
  active,
  onPress,
  children,
}: {
  iconName: IconName;
  label: string;
  compact: boolean;
  active?: boolean;
  onPress: () => void;
  children?: React.ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className={`topbar-icon-button ${compact ? 'topbar-icon-button-compact' : ''} ${children ? 'px-2' : ''} ${
        active ? 'bg-white/30' : ''
      }`}>
      <SymbolView name={iconName} size={compact ? 14 : 17} tintColor="#fff" />
      {children}
    </Pressable>
  );
}

/** Balance (held in rupees, shown as bot coins) + top up, like the web app's WalletBadge. */
function WalletBadge({ balance, loading, compact }: { balance: number; loading: boolean; compact: boolean }) {
  const low = !loading && balance <= 0;
  return (
    <View
      className="topbar-pill gap-0 px-0 py-0"
      style={low ? { borderColor: '#fbbf24', backgroundColor: '#fffbeb' } : undefined}
      accessibilityLabel={`Wallet balance ${fmtCoins(balance)} (${fmtINR(balance)})`}>
      <View className={`flex-row items-center gap-1.5 py-1 ${compact ? 'px-2' : 'px-3'}`}>
        {!compact && <SymbolView name={ICONS.wallet} size={16} tintColor={low ? '#d97706' : BP_PRIMARY} />}
        {loading ? (
          <View className="h-3 w-10 rounded bg-black/10" />
        ) : (
          <Text className="topbar-pill-text" numberOfLines={1} style={low ? { color: '#b45309' } : undefined}>
            {fmtCoins(balance)}
          </Text>
        )}
      </View>
      <View className="h-4 w-px bg-[#e2e8f0]" />
      {/* TODO: open the wallet top-up flow once it is ported. */}
      <Pressable accessibilityRole="button" accessibilityLabel="Top up" className={compact ? 'px-2' : 'px-3'}>
        <Text className="topbar-pill-text">{compact ? '+' : '+ Top up'}</Text>
      </Pressable>
    </View>
  );
}

/** A small pop-up card under the top bar, used for the org and account menus. */
function TopBarMenu({
  visible,
  onClose,
  offsetTop,
  left,
  right,
  header,
  height,
  width,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  /** Distance from the top of the header (below the safe area) to the menu. */
  offsetTop: number;
  left?: number;
  right?: number;
  /** Stays fixed at the top while `children` scroll. */
  header?: React.ReactNode;
  /** Tallest the menu may get; it's also kept on screen. */
  height?: number;
  width?: number;
  children: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const top = insets.top + offsetTop + 4;
  // Long lists (e.g. many departments) scroll inside the card instead of running off screen.
  const roomOnScreen = Dimensions.get('window').height - top - insets.bottom - 16;
  const maxHeight = height ? Math.min(height, roomOnScreen) : roomOnScreen;
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable accessibilityLabel="Close menu" className="flex-1" onPress={onClose} />
      <View className="menu-card" style={{ top, left, right, maxHeight, ...(width ? { width, minWidth: width } : null) }}>
        {header}
        <ScrollView bounces={false} showsVerticalScrollIndicator persistentScrollbar style={{ flexGrow: 0 }}>
          {children}
        </ScrollView>
      </View>
    </Modal>
  );
}

function MenuRow({
  iconName,
  label,
  danger,
  selected,
  compact,
  onPress,
}: {
  iconName?: IconName;
  label: string;
  danger?: boolean;
  selected?: boolean;
  /** Shorter row with smaller text, for long lists. */
  compact?: boolean;
  onPress?: () => void;
}) {
  const color = danger ? '#ef4444' : selected ? BP_PRIMARY : '#1f2937';
  return (
    <Pressable
      accessibilityRole="menuitem"
      accessibilityState={{ selected }}
      disabled={!onPress}
      onPress={onPress}
      className={`menu-item ${selected ? 'bg-[#185FA5]/10' : ''}`}
      style={compact ? { paddingVertical: 7, paddingHorizontal: 14 } : undefined}>
      {iconName && <SymbolView name={iconName} size={18} tintColor={danger ? color : '#64748b'} />}
      <Text
        numberOfLines={1}
        className={`menu-item-text ${onPress ? '' : 'opacity-50'} ${selected ? 'font-semibold' : ''}`}
        style={[{ color }, compact ? { fontSize: 13.5 } : null]}>
        {label}
      </Text>
    </Pressable>
  );
}

/* ─── Module screens (stand-ins) ──────────────────────────────── */
/**
 * Placeholder for the module pages the web app imports (OrgProfile, RolesPage,
 * DepartmentPage, KpisPage, ...). Replace each case in `ModuleContent` with the
 * real screen once it is converted.
 */
function ModulePlaceholder({ moduleKey, tab }: { moduleKey: string; tab?: string }) {
  const meta = MODULE_METADATA[moduleKey];
  if (!meta) {
    return (
      <Text className="mt-8 text-center text-[20px] font-medium text-black/60">
        Select a module from the home screen.
      </Text>
    );
  }
  return (
    <View className="items-center rounded-xl border-[1.5px] border-black/10 bg-white px-6 py-12">
      <View className="mb-4 h-[52px] w-[52px] items-center justify-center rounded-xl" style={{ backgroundColor: meta.accent }}>
        <SymbolView name={meta.icon} size={26} tintColor="#fff" />
      </View>
      <Text className="text-[18px] font-bold text-[#16223f]">{meta.gridLabel ?? meta.navLabel}</Text>
      {tab ? <Text className="mt-1 text-[13px] text-[#64748b]">Tab: {tab}</Text> : null}
      <Text className="mt-2 text-center text-[13px] text-[#64748b]">{meta.desc}</Text>
      <Text className="mt-4 text-center text-[13px] text-[#94a3b8]">
        This screen hasn&apos;t been converted to the app yet.
      </Text>
    </View>
  );
}

/** Modules whose screen draws its own page background and padding. */
const FULL_BLEED_MODULES = new Set(['kpi-templates', 'transaction-registers', 'document-space', 'capabilities', 'referral-rewards']);

function ModuleContent({ moduleKey, tab, userName }: { moduleKey: string; tab?: string; userName?: string }) {
  if (moduleKey === 'kpi-templates') {
    return <KpisPage apiBase="/admin" pageMode="kpis" />;
  }
  if (moduleKey === 'transaction-registers') {
    return <KpisPage apiBase="/admin" pageMode="registers" />;
  }
  if (moduleKey === 'referral-rewards') {
    return <ReferralRewardsPage />;
  }
  if (moduleKey === 'capabilities') {
    return <CapabilitiesPage />;
  }
  if (moduleKey === 'document-space') {
    return <DocumentSpacePage tab={tab} userName={userName} />;
  }
  return <ModulePlaceholder moduleKey={moduleKey} tab={tab} />;
}

/** Stand-in for the web app's SettingsPage, shown full screen like on the web. */
function SettingsScreen({ tab }: { tab?: string }) {
  const insets = useSafeAreaInsets();
  return (
    <View className="flex-1 bg-[#eef2f8]" style={{ paddingTop: insets.top }}>
      <StatusBar style="dark" />
      <View className="flex-row items-center gap-2 px-4 py-3">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={() => goTo('organization-profile')}
          className="h-9 w-9 items-center justify-center rounded-full hover:bg-black/5">
          <SymbolView name={ICONS.back} size={18} tintColor={BP_NAVY} />
        </Pressable>
        <Text className="text-[18px] font-bold text-[#16223f]">Settings</Text>
      </View>
      <View className="px-4">
        <Text className="text-[13px] text-[#64748b]">
          {tab ? `Tab: ${tab}. ` : ''}This screen hasn&apos;t been converted to the app yet.
        </Text>
      </View>
    </View>
  );
}

/* ─── Main component ──────────────────────────────────────────── */
export default function AdminDashboardScreen() {
  const { module, tab } = useLocalSearchParams<{ module?: string; tab?: string }>();
  const currentPage = typeof module === 'string' ? module : '';
  const { profile, organizations, currentOrg, departments, departmentKey, wallet, logout } =
    useAdminSession(currentPage);
  const isMobile = useIsMobile();
  const insets = useSafeAreaInsets();

  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [orgMenuOpen, setOrgMenuOpen] = useState(false);
  const [deptMenuOpen, setDeptMenuOpen] = useState(false);
  /** Where the org selector sits in the second row, so its menu opens right under it. */
  const [orgMenuLeft, setOrgMenuLeft] = useState(24);

  const moduleList = ALL_MODULES;
  const docIntelOn = isDocIntelEnabled();

  /* current page */
  const isHome = currentPage === '';
  const redirect = REDIRECTS[currentPage];
  const activeModule = moduleList.find((m) => moduleNameToPath(m.moduleName) === currentPage);
  const activeLabel = activeModule ? moduleMeta(activeModule).label : '';

  /* keep old links working */
  useEffect(() => {
    if (redirect) goTo(redirect.module, redirect.tab ?? tab);
  }, [redirect, tab]);

  /* Android back button: inside a module, go back to the home grid */
  useEffect(() => {
    if (isHome) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      goTo('');
      return true;
    });
    return () => sub.remove();
  }, [isHome]);

  /* display name */
  const displayName = profile?.userName?.trim() || 'Admin';
  const userName = profile?.userName?.trim() ?? '';
  const avatarLetter = displayName.charAt(0).toUpperCase();
  const orgName = currentOrg?.orgName || currentOrg?.name || '';

  /* account menu */
  const handleSettings = () => {
    setAccountMenuOpen(false);
    goTo('settings');
  };
  const handleLogout = () => {
    setAccountMenuOpen(false);
    // Logging out signs the session out, which makes the dashboard unavailable, so the router moves to /login.
    leave(() => logout());
  };

  /* org menu */
  const handleOrgChange = async (org: Organization) => {
    try {
      await switchTenant(org);
      setCurrentOrg(org);
      setTenantId(org._id);
      router.setParams({ module: undefined, tab: undefined });
    } catch (err) {
      console.error(err);
    }
    setOrgMenuOpen(false);
  };

  /* department menu */
  const handleDeptChange = (id: string) => {
    setDeptMenuOpen(false);
    departments.select(id);
  };

  if (currentPage === 'settings') {
    return <SettingsScreen tab={tab} />;
  }

  return (
    <View className="flex-1 bg-[#eef2f8]">
      <StatusBar style="light" />

      {/* ══════════ TOP BAR ══════════ */}
      <LinearGradient
        colors={[BP_NAVY, BP_PRIMARY, BP_ACCENT]}
        locations={[0, 0.55, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={{ paddingTop: insets.top, zIndex: 10 }}>
        {/* ── Row 1: title on the left, quick actions + account on the right ── */}
        <View className="admin-topbar" style={{ height: TOP_H }}>
          {/* back to home — inside a module */}
          {!isHome && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back to home"
              onPress={() => goTo('')}
              className="-ml-1 h-8 w-8 items-center justify-center rounded-full hover:bg-white/15">
              <SymbolView name={ICONS.back} size={16} tintColor="#fff" />
            </Pressable>
          )}

          {/* title: "Admin Panel" on home, "Admin Panel / Module" (desktop) or the module name (mobile) elsewhere */}
          <View className="min-w-0 flex-1 flex-row items-center gap-2">
            {(isHome || !isMobile) && (
              <Pressable accessibilityRole="link" onPress={() => goTo('')} className="shrink-0 hover:opacity-85">
                <Text
                  className={`font-extrabold tracking-[-0.2px] text-white ${isMobile ? 'text-[17px]' : 'text-[18px]'}`}>
                  Admin <Text className="text-[#9cc9f5]">Panel</Text>
                </Text>
              </Pressable>
            )}
            {!isHome && activeLabel ? (
              <>
                {!isMobile && <Text className="text-[16px] text-white/50">/</Text>}
                <Text
                  numberOfLines={1}
                  className={`shrink font-bold text-white ${isMobile ? 'text-[16px]' : 'text-[14px]'}`}>
                  {activeLabel}
                </Text>
              </>
            ) : null}
          </View>

          <TopBarIconButton
            iconName={ICONS.gift}
            label="Refer & Earn"
            compact={false}
            active={currentPage === 'referral-rewards'}
            onPress={() => goTo('referral-rewards')}>
            {!isMobile && <Text className="text-[12px] font-semibold text-white">Refer &amp; Earn</Text>}
          </TopBarIconButton>

          <TopBarIconButton
            iconName={ICONS.help}
            label="Help & Support"
            compact={false}
            active={currentPage === 'help-support'}
            onPress={() => goTo('help-support')}>
            {!isMobile && <Text className="text-[12px] font-semibold text-white">Help &amp; Support</Text>}
          </TopBarIconButton>

          {/* notifications (template reviews) — stand-in for AdminNotificationBell */}
          {docIntelOn && (
            <TopBarIconButton
              iconName={ICONS.bell}
              label="Notifications"
              compact={false}
              onPress={() => goTo('document-space', 'reviews')}
            />
          )}

          {/* account */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Account"
            onPress={() => setAccountMenuOpen(true)}
            className="ml-1 rounded-full bg-white/90 p-[2px] hover:bg-white">
            <View className="h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-[#185FA5]">
              {profile?.profileImage ? (
                <Image source={profile.profileImage} className="h-full w-full" contentFit="cover" />
              ) : (
                <Text className="text-[13px] font-bold text-white">{avatarLetter}</Text>
              )}
            </View>
          </Pressable>
        </View>

        {/* ── Row 2: organization + department selectors on the left, wallet on the right ── */}
        <View
          className="flex-row items-center gap-2 border-t border-white/15 px-3 md:px-6"
          style={{ height: SUB_H }}>
          {/* departments — first; hidden until the list loads, or when this admin has none */}
          {departments.visible && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Switch department"
              disabled={!departments.canSwitch}
              onPress={() => setDeptMenuOpen(true)}
              className={`topbar-pill min-w-0 shrink ${isMobile ? 'px-2' : ''}`}>
              {!isMobile && <SymbolView name={ICONS.departments} size={15} tintColor={BP_PRIMARY} />}
              <Text numberOfLines={1} className={`topbar-pill-text shrink ${isMobile ? 'text-[13px]' : 'max-w-[200px]'}`}>
                {departments.label}
              </Text>
              {departments.canSwitch && <SymbolView name={ICONS.chevronDown} size={16} tintColor={BP_PRIMARY} />}
            </Pressable>
          )}

          <View className="flex-1" />

          {/* organization — in the middle */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Switch organization"
            onPress={() => setOrgMenuOpen(true)}
            onLayout={(e) => setOrgMenuLeft(e.nativeEvent.layout.x)}
            className={`topbar-pill min-w-0 shrink ${isMobile ? 'px-2' : ''}`}>
            {!isMobile && <SymbolView name={ICONS.fallback} size={15} tintColor={BP_PRIMARY} />}
            <Text numberOfLines={1} className={`topbar-pill-text shrink ${isMobile ? 'text-[13px]' : 'max-w-[240px]'}`}>
              {orgName || 'Organization'}
            </Text>
            <SymbolView name={ICONS.chevronDown} size={16} tintColor={BP_PRIMARY} />
          </Pressable>

          <View className="flex-1" />

          {/* wallet balance + top up */}
          <WalletBadge balance={wallet.balance} loading={wallet.loading} compact={isMobile} />
        </View>
      </LinearGradient>

      {/* ══════════ ORG MENU ══════════ */}
      <TopBarMenu
        visible={orgMenuOpen}
        onClose={() => setOrgMenuOpen(false)}
        offsetTop={TOP_H + SUB_H}
        // keep the 220px-wide menu on screen
        left={Math.max(12, Math.min(orgMenuLeft, Dimensions.get('window').width - 232))}>
        <Text className="px-4 py-2 text-[12px] text-black/60">Organizations</Text>
        {organizations.map((org) => (
          <MenuRow
            key={org._id}
            label={org.orgName || org.name || org._id}
            selected={currentOrg?._id === org._id}
            onPress={() => handleOrgChange(org)}
          />
        ))}
        {!organizations.length && <MenuRow label="No organizations" />}
      </TopBarMenu>

      {/* ══════════ DEPARTMENT MENU ══════════ */}
      <TopBarMenu
        visible={deptMenuOpen}
        onClose={() => setDeptMenuOpen(false)}
        offsetTop={TOP_H + SUB_H}
        left={isMobile ? 12 : 24}
        // Small menu: about 7 departments visible, the rest scroll.
        width={240}
        height={320}
        header={
          <>
            <Text className="text-black/60" style={{ fontSize: 11.5, paddingHorizontal: 14, paddingVertical: 6 }}>
              Department
            </Text>
            {departments.options[0]?._id === '' && (
              <>
                <MenuRow
                  compact
                  label={departments.options[0].departmentName}
                  selected={departments.isActive(departments.options[0])}
                  onPress={() => handleDeptChange('')}
                />
                <View className="menu-divider" style={{ marginBottom: 0 }} />
              </>
            )}
          </>
        }>
        {departments.options
          .filter((dept) => dept._id !== '')
          .map((dept) => (
            <MenuRow
              key={dept._id}
              compact
              label={dept.departmentName}
              selected={departments.isActive(dept)}
              onPress={() => handleDeptChange(dept._id)}
            />
          ))}
      </TopBarMenu>

      {/* ══════════ ACCOUNT MENU ══════════ */}
      <TopBarMenu
        visible={accountMenuOpen}
        onClose={() => setAccountMenuOpen(false)}
        offsetTop={TOP_H}
        right={isMobile ? 12 : 24}>
        <View className="px-4 py-2">
          <Text className="text-[15px] font-bold" style={{ color: BP_NAVY }}>
            {displayName}
          </Text>
        </View>
        <View className="menu-divider" />
        <MenuRow iconName={ICONS.settings} label="Settings" onPress={handleSettings} />
        <View className="menu-divider" />
        <MenuRow iconName={ICONS.logout} label="Logout" danger onPress={handleLogout} />
      </TopBarMenu>

      {/* ══════════ CONTENT ══════════ */}
      <ScrollView
        className="flex-1"
        keyboardShouldPersistTaps="handled"
        contentContainerClassName={
          FULL_BLEED_MODULES.has(currentPage) ? 'grow' : 'px-3 py-4 sm:px-4 md:px-6 md:py-6'
        }>
        {isHome ? (
          <HomeDashboard
            key={departmentKey}
            moduleList={moduleList}
            orgName={orgName}
            userName={userName}
            isMobile={isMobile}
          />
        ) : redirect ? null : (
          <ModuleContent key={departmentKey} moduleKey={currentPage} tab={tab} userName={userName} />
        )}
      </ScrollView>

      {/* ══════════ MOBILE BOTTOM NAV ══════════ */}
      {isMobile && <MobileBottomNav currentPage={currentPage} moduleList={moduleList} />}

    </View>
  );
}
