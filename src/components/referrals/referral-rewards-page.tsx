import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Share, Text, useWindowDimensions, View } from 'react-native';
import { SymbolView } from 'expo-symbols';

import { useNotice } from '@/components/ui/admin-panels';
import { AppButton, Card, Chip, TextField } from '@/components/ui/form-controls';
import { icon, type IconName } from '@/components/ui/icon';
import { api, ApiRequestError } from '@/lib/api';
import { isValidEmail } from '@/lib/auth-api';

type ReferralStatus = 'pending' | 'processing' | 'rewarded' | 'failed' | 'invited';
type ReferralRow = { id: string; orgName?: string; status: ReferralStatus; coins?: number; joinedAt?: string; rewardedAt?: string | null };
type MyReferral = {
  code: string;
  expiresAt?: string | null;
  expiryDays?: number;
  rewards?: Record<string, unknown> | null;
  stats?: { total?: number; rewarded?: number; coinsEarned?: number };
  referrals?: ReferralRow[];
};

const ACCENT = '#d97706';
const PAGE_BG = '#F5F4FB';
const BORDER = '#e2e8f0';

const ICONS = {
  gift: icon('gift.fill', 'card_giftcard'),
  share: icon('square.and.arrow.up', 'share'),
  mail: icon('envelope', 'mail'),
  send: icon('paperplane.fill', 'send'),
  people: icon('person.2.fill', 'group'),
  check: icon('checkmark.seal.fill', 'verified'),
  coins: icon('dollarsign.circle.fill', 'paid'),
  refresh: icon('arrow.clockwise', 'refresh'),
  org: icon('building.2', 'domain'),
};

const STATUS_STYLE: Record<ReferralStatus, { label: string; color: string; bg: string }> = {
  rewarded: { label: 'Rewarded', color: '#15803d', bg: '#dcfce7' },
  pending: { label: 'Pending', color: '#b45309', bg: '#fef3c7' },
  processing: { label: 'Processing', color: '#1d4ed8', bg: '#dbeafe' },
  failed: { label: 'Failed', color: '#b91c1c', bg: '#fee2e2' },
  invited: { label: 'Invited', color: '#6d28d9', bg: '#ede9fe' },
};

const formatDate = (value?: string | null) => {
  const d = value ? new Date(value) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '';
};

const coinsFor = (rewards: MyReferral['rewards'], pattern: RegExp) => {
  const hit = Object.entries(rewards ?? {}).find(([k, v]) => pattern.test(k) && typeof v === 'number');
  return hit ? (hit[1] as number) : null;
};

const errorText = (err: unknown, fallback: string) => {
  if (!(err instanceof ApiRequestError)) return fallback;
  const message = (err.response?.data as { message?: string } | null | undefined)?.message;
  return message || (err.response ? fallback : err.message);
};

function StatTile({ iconName, label, value, color }: { iconName: IconName; label: string; value: number; color: string }) {
  return (
    <View className="min-w-[140px] flex-1 flex-row items-center bg-white" style={{ gap: 12, padding: 16, borderRadius: 14, borderWidth: 1.5, borderColor: BORDER }}>
      <View className="items-center justify-center" style={{ width: 40, height: 40, borderRadius: 10, backgroundColor: `${color}1A` }}>
        <SymbolView name={iconName} size={20} tintColor={color} />
      </View>
      <View>
        <Text className="font-extrabold text-[#16223f]" style={{ fontSize: 22 }}>{value}</Text>
        <Text style={{ fontSize: 12.5, color: '#64748b' }}>{label}</Text>
      </View>
    </View>
  );
}

function ReferralItem({ row, last }: { row: ReferralRow; last: boolean }) {
  const style = STATUS_STYLE[row.status] ?? STATUS_STYLE.pending;
  const joined = formatDate(row.joinedAt);
  const rewarded = formatDate(row.rewardedAt);
  return (
    <View className="flex-row items-center" style={{ gap: 12, paddingVertical: 12, borderBottomWidth: last ? 0 : 1, borderBottomColor: BORDER }}>
      <View className="items-center justify-center" style={{ width: 36, height: 36, borderRadius: 9, backgroundColor: '#f1f5f9' }}>
        <SymbolView name={ICONS.org} size={18} tintColor="#64748b" />
      </View>
      <View className="min-w-0 flex-1">
        <Text numberOfLines={1} className="font-bold text-[#16223f]" style={{ fontSize: 14 }}>{row.orgName || 'New organization'}</Text>
        <Text numberOfLines={1} style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>
          {[joined && `Joined ${joined}`, rewarded && `Rewarded ${rewarded}`].filter(Boolean).join(' · ')}
        </Text>
      </View>
      <View className="items-end" style={{ gap: 4 }}>
        <Chip label={style.label} color={style.color} backgroundColor={style.bg} bold height={22} fontSize={11} />
        {row.status === 'rewarded' && !!row.coins && <Text className="font-bold" style={{ fontSize: 12.5, color: '#15803d' }}>+{row.coins} coins</Text>}
      </View>
    </View>
  );
}

export default function ReferralRewardsPage() {
  const isMobile = useWindowDimensions().width < 600;
  const [notify, noticeBanner] = useNotice();
  const [data, setData] = useState<MyReferral | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [email, setEmail] = useState('');
  const [sending, setSending] = useState(false);

  const fetchReferral = useCallback(
    () =>
      api
        .request<MyReferral>({ method: 'get', url: '/referral/me' })
        .then((res) => {
          setData(res.data);
          setLoadError('');
        })
        .catch((err) => setLoadError(errorText(err, 'Could not load referral details.')))
        .finally(() => setLoading(false)),
    [],
  );

  useEffect(() => {
    fetchReferral();
  }, [fetchReferral]);

  const load = () => {
    setLoading(true);
    fetchReferral();
  };

  const shareCode = async () => {
    if (!data?.code) return;
    try {
      await Share.share({ message: `Join me on BotsPlanet! Use my referral code ${data.code} when you register.` });
    } catch {
      notify({ text: `Sharing isn't available here. Your referral code is ${data.code}.`, error: true, ms: 6000 });
    }
  };

  const sendInvite = async () => {
    const value = email.trim();
    if (!isValidEmail(value)) {
      notify({ text: 'Please enter a valid email address.', error: true });
      return;
    }
    setSending(true);
    try {
      await api.request({ method: 'post', url: '/referral/invite', data: { email: value } });
      setEmail('');
      notify({ text: `Invite recorded for ${value}.` });
      load();
    } catch (err) {
      notify({ text: errorText(err, 'Could not record the invite.'), error: true, ms: 6000 });
    } finally {
      setSending(false);
    }
  };

  const referrerCoins = coinsFor(data?.rewards, /referrer/i);
  const referredCoins = coinsFor(data?.rewards, /referred|friend|invitee/i);
  const expires = formatDate(data?.expiresAt);
  const referrals = data?.referrals ?? [];

  return (
    <View className="flex-1" style={{ backgroundColor: PAGE_BG }}>
      {noticeBanner}
      <View style={{ padding: isMobile ? 12 : 24, gap: 20 }}>
        <View className="flex-row flex-wrap items-center justify-between" style={{ gap: 12 }}>
          <Text className="font-extrabold text-[#16223f]" style={{ fontSize: 22 }}>Referral Rewards</Text>
          <AppButton label="Refresh" variant="outlined" size="small" startIcon={ICONS.refresh} disabled={loading} onPress={load} />
        </View>

        {loading && !data ? (
          <Card className="items-center p-12">
            <ActivityIndicator color={ACCENT} />
            <Text style={{ fontSize: 14, color: '#94a3b8', marginTop: 12 }}>Loading your referral details…</Text>
          </Card>
        ) : !data ? (
          <Card className="items-center p-12">
            <Text className="text-center" style={{ fontSize: 14, color: '#b91c1c', marginBottom: 16 }}>{loadError}</Text>
            <AppButton label="Try again" color={ACCENT} onPress={load} />
          </Card>
        ) : (
          <>
            <View className="overflow-hidden bg-white" style={{ borderRadius: 16, borderWidth: 1.5, borderColor: `${ACCENT}40` }}>
              <View className="flex-row items-center" style={{ gap: 12, padding: 18, backgroundColor: `${ACCENT}12` }}>
                <View className="items-center justify-center" style={{ width: 44, height: 44, borderRadius: 11, backgroundColor: ACCENT }}>
                  <SymbolView name={ICONS.gift} size={24} tintColor="#fff" />
                </View>
                <View className="min-w-0 flex-1">
                  <Text className="font-extrabold text-[#16223f]" style={{ fontSize: 17 }}>Refer &amp; Earn</Text>
                  <Text style={{ fontSize: 13, color: '#64748b', marginTop: 2 }}>
                    {referrerCoins !== null || referredCoins !== null
                      ? [referrerCoins !== null && `You earn ${referrerCoins} coins`, referredCoins !== null && `they get ${referredCoins} coins`].filter(Boolean).join(', ') + ' for every organization that joins with your code.'
                      : 'Invite other organizations and earn coins when they join with your code.'}
                  </Text>
                </View>
              </View>
              <View style={{ padding: 18, gap: 14 }}>
                <Text className="font-semibold uppercase text-[#64748b]" style={{ fontSize: 12, letterSpacing: 0.5 }}>Your referral code</Text>
                <View className="flex-row flex-wrap items-center" style={{ gap: 12 }}>
                  <View style={{ paddingHorizontal: 18, paddingVertical: 10, borderRadius: 10, borderWidth: 1.5, borderStyle: 'dashed', borderColor: ACCENT, backgroundColor: '#fffbeb' }}>
                    <Text selectable className="font-extrabold" style={{ fontSize: 22, letterSpacing: 2, color: '#92400e' }}>{data.code}</Text>
                  </View>
                  <AppButton label="Share code" color={ACCENT} startIcon={ICONS.share} onPress={shareCode} />
                </View>
                {(expires || !!data.expiryDays) && (
                  <Text style={{ fontSize: 12.5, color: '#94a3b8' }}>
                    {expires ? `Valid until ${expires}.` : ''}
                    {data.expiryDays ? ` Each code stays valid for ${data.expiryDays} days.` : ''}
                  </Text>
                )}
              </View>
            </View>

            <View className="flex-row flex-wrap" style={{ gap: 12 }}>
              <StatTile iconName={ICONS.people} label="Total referrals" value={data.stats?.total ?? 0} color="#2563eb" />
              <StatTile iconName={ICONS.check} label="Rewarded" value={data.stats?.rewarded ?? 0} color="#16a34a" />
              <StatTile iconName={ICONS.coins} label="Coins earned" value={data.stats?.coinsEarned ?? 0} color={ACCENT} />
            </View>

            <Card>
              <View className="flex-row items-center" style={{ gap: 8, marginBottom: 6 }}>
                <SymbolView name={ICONS.mail} size={18} tintColor={ACCENT} />
                <Text className="font-bold text-[#16223f]" style={{ fontSize: 15 }}>Invite by email</Text>
              </View>
              <Text style={{ fontSize: 13, color: '#64748b', marginBottom: 12 }}>
                Send your code to someone, then record their email here so you can track the invite.
              </Text>
              <View style={{ flexDirection: isMobile ? 'column' : 'row', gap: 10 }}>
                <View className="flex-1">
                  <TextField
                    startIcon={ICONS.mail}
                    value={email}
                    onChangeText={setEmail}
                    placeholder="name@company.com"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    returnKeyType="send"
                    onSubmitEditing={sendInvite}
                  />
                </View>
                <AppButton label="Send invite" color={ACCENT} startIcon={ICONS.send} loading={sending} onPress={sendInvite} />
              </View>
            </Card>

            <Card>
              <View className="flex-row items-center justify-between" style={{ marginBottom: 4 }}>
                <Text className="font-bold text-[#16223f]" style={{ fontSize: 15 }}>Your referrals</Text>
                <Chip label={`${referrals.length}`} color={ACCENT} backgroundColor={`${ACCENT}18`} bold height={22} fontSize={11} />
              </View>
              {referrals.length === 0 ? (
                <Text style={{ fontSize: 13.5, color: '#94a3b8', paddingVertical: 16 }}>No referrals yet. Share your code to get started.</Text>
              ) : (
                referrals.map((r, i) => <ReferralItem key={r.id ?? i} row={r} last={i === referrals.length - 1} />)
              )}
            </Card>
          </>
        )}
      </View>
    </View>
  );
}
