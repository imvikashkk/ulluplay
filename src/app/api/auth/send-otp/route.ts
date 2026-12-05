import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';
import { attributionVia, mappingIdOf } from '@/lib/attribution';
import { generateUserToken } from '@/lib/userAuth';
import { isTestMobile, ensureTestSubscription } from '@/lib/testAccount';

export async function POST(req: NextRequest) {
  try {
    const {
      mobile,
      campaignSlug = '',
      metaCampaignId = '',
      metaCampaignName = '',
      metaAdsetId = '',
      metaAdsetName = '',
      metaAdId = '',
      metaAdName = '',
      attrVia = '',
      adMappingId = '',
      fbp: bodyFbp = '',
      fbc: bodyFbc = '',
    } = await req.json();

    if (!mobile || !/^[6-9]\d{9}$/.test(mobile)) {
      return NextResponse.json(
        { success: false, message: 'Invalid mobile number' },
        { status: 400 },
      );
    }

    // _fbp/_fbc come automatically in request cookies — use those, fallback to body values
    const fbp = req.cookies.get('_fbp')?.value || bodyFbp || '';
    const fbc = req.cookies.get('_fbc')?.value || bodyFbc || '';

    // Unresolved Meta macros ({{adset.id}} etc.) and empty values → null
    const clean = (v: unknown) =>
      typeof v === 'string' && v && !v.includes('{{') ? v : null;

    // Save attribution (campaign + fbp/fbc). Also when there's no slug but we have an ad click,
    // so a later payment (other tab / browser) can still send fbc to Meta.
    const slugOk = !!campaignSlug && !campaignSlug.includes('{{');
    if (slugOk || fbc || clean(metaCampaignId) || clean(metaAdId)) {
      try {
        await pool.query(
          `INSERT INTO phone_attributions (mobile, campaign_slug, meta_campaign_id, meta_campaign_name,
             meta_adset_id, meta_adset_name, meta_ad_id, meta_ad_name, fbp, fbc, attribution_via, ad_mapping_id)
           VALUES ($1, $2, $3, $4, $7, $8, $9, $10, $5, $6, $11, $12)
           ON CONFLICT (mobile) DO UPDATE SET
             campaign_slug      = EXCLUDED.campaign_slug,
             meta_campaign_id   = EXCLUDED.meta_campaign_id,
             meta_campaign_name = EXCLUDED.meta_campaign_name,
             meta_adset_id      = EXCLUDED.meta_adset_id,
             meta_adset_name    = EXCLUDED.meta_adset_name,
             meta_ad_id         = EXCLUDED.meta_ad_id,
             meta_ad_name       = EXCLUDED.meta_ad_name,
             fbp                = EXCLUDED.fbp,
             fbc                = EXCLUDED.fbc,
             attribution_via    = EXCLUDED.attribution_via,
             ad_mapping_id      = EXCLUDED.ad_mapping_id`,
          [
            mobile,
            slugOk ? campaignSlug : null,
            metaCampaignId && !metaCampaignId.includes('{{')
              ? metaCampaignId
              : null,
            metaCampaignName && !metaCampaignName.includes('{{')
              ? metaCampaignName
              : null,
            fbp || null,
            fbc || null,
            clean(metaAdsetId),
            clean(metaAdsetName),
            clean(metaAdId),
            clean(metaAdName),
            slugOk ? attributionVia(attrVia) : null,
            slugOk ? mappingIdOf(adMappingId) : null,
          ],
        );
      } catch (attrErr) {
        console.error('phone_attributions save error:', attrErr);
      }
    }

    // Test account — keep its subscription active, then log in like any subscriber
    if (isTestMobile(mobile)) {
      await ensureTestSubscription();
    }

    // Active subscription → log in directly (OTP step removed)
    const subCheck = await pool.query(
      `SELECT u.id AS user_id, u.mobile,
              GREATEST(EXTRACT(EPOCH FROM (s.end_date - NOW()))::int, 60) AS secs_left
       FROM subscriptions s
       JOIN users u ON u.id = s.user_id
       WHERE u.mobile = $1 AND s.status = 'active' AND s.end_date > NOW()
       ORDER BY s.end_date DESC
       LIMIT 1`,
      [mobile],
    );

    if (subCheck.rows.length > 0) {
      const { user_id: subUserId, secs_left: secsLeft } = subCheck.rows[0];
      await pool.query(`UPDATE users SET updated_at = NOW() WHERE id = $1`, [subUserId]);

      const subToken = generateUserToken(subUserId, secsLeft);
      const subResponse = NextResponse.json({ success: true, isSubscribed: true, mobile });
      const cookieOpts = {
        path: '/',
        maxAge: secsLeft,
        sameSite: 'lax' as const,
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
      };
      subResponse.cookies.set('mr_token', subToken, cookieOpts);
      subResponse.cookies.set('mr_has_sub', '1', cookieOpts);
      // Clear legacy cookies
      subResponse.cookies.set('mr_uid', '', { path: '/', maxAge: 0 });
      subResponse.cookies.set('mr_sub', '', { path: '/', maxAge: 0 });
      return subResponse;
    }

    // Unsubscribed user — upsert user, set auth token, send to subscription page
    const userRes = await pool.query(
      `INSERT INTO users (mobile) VALUES ($1)
       ON CONFLICT (mobile) DO UPDATE SET updated_at = NOW()
       RETURNING id`,
      [mobile],
    );
    const userId: number = userRes.rows[0].id;

    const token = generateUserToken(userId, 60 * 60 * 24 * 3); // 3 days

    const response = NextResponse.json({ success: true, isSubscribed: false });
    response.cookies.set('mr_token', token, {
      path: '/',
      maxAge: 60 * 60 * 24 * 3,
      sameSite: 'lax',
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
    });
    response.cookies.set('mr_has_sub', '0', {
      path: '/',
      maxAge: 60 * 60 * 24 * 3,
      sameSite: 'lax',
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
    });
    return response;
  } catch (err) {
    console.error('send-otp error:', err);
    return NextResponse.json(
      { success: false, message: 'Server error' },
      { status: 500 },
    );
  }
}
