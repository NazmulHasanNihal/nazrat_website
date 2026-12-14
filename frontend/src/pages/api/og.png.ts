import { ImageResponse } from '@vercel/og';
import type { APIRoute } from 'astro';

export const config = {
  runtime: 'edge', // Vercel edge runtime for speed
};

export const GET: APIRoute = async ({ request }) => {
  try {
    const url = new URL(request.url);
    if (url.search.length > 1024) {
      return new Response('Query string too long', { status: 400 });
    }
    const { searchParams } = url;

    // Dynamic params passed via URL (strictly length-bounded)
    const rawTitle = searchParams.get('title');
    const title = rawTitle
      ? rawTitle.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 100) || 'NAZRAT - Vision Of Beauty'
      : 'NAZRAT - Vision Of Beauty';

    const rawPrice = searchParams.get('price');
    const price = rawPrice ? rawPrice.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 30) : null;

    const rawImage = searchParams.get('image');
    const image = rawImage && rawImage.length <= 500 ? rawImage : null;

    // Safe background URL validation (SSRF / Image Injection protection)
    const DEFAULT_BG = 'https://images.unsplash.com/photo-1584852936952-47e1bf1f8d46?q=80&w=1200&auto=format&fit=crop';
    let bgUrl = DEFAULT_BG;

    if (image) {
      try {
        const parsed = new URL(image);
        const allowedHosts = [
          'images.unsplash.com',
          'hnehrjejdpnmbhsjkhot.supabase.co',
          'nazrat.com',
        ];
        const isAllowed = parsed.protocol === 'https:' && 
          allowedHosts.some(h => parsed.hostname === h || parsed.hostname.endsWith(`.${h}`));
        if (isAllowed) {
          bgUrl = parsed.href;
        }
      } catch {
        bgUrl = DEFAULT_BG;
      }
    }

    // Fetch the brand font if we wanted to (omitted for brevity, using system fonts)
    
    // Create the SVG template using Tailwind-like syntax in satori
    const html = {
      type: 'div',
      props: {
        style: {
          height: '100%',
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundImage: `url(${bgUrl})`,
          backgroundSize: '1200px 630px',
          backgroundPosition: 'center',
        },
        children: [
          {
            type: 'div',
            props: {
              style: {
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                backgroundColor: 'rgba(0, 0, 0, 0.5)', // Dark overlay for text readability
              },
            },
          },
          {
            type: 'div',
            props: {
              style: {
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                border: '4px solid #C4A47C', // brand-gold
                padding: '40px 60px',
                zIndex: 10,
                backgroundColor: 'rgba(23, 38, 33, 0.85)', // brand-forest with opacity
              },
              children: [
                {
                  type: 'h1',
                  props: {
                    style: {
                      fontSize: '60px',
                      fontWeight: 'bold',
                      color: '#ffffff',
                      marginBottom: '20px',
                      fontFamily: 'serif',
                      textAlign: 'center',
                    },
                    children: title,
                  },
                },
                price && {
                  type: 'div',
                  props: {
                    style: {
                      fontSize: '40px',
                      color: '#C4A47C',
                      fontWeight: '600',
                      letterSpacing: '2px',
                    },
                    children: price,
                  },
                },
                {
                  type: 'div',
                  props: {
                    style: {
                      fontSize: '24px',
                      color: '#F9F6F0', // brand-cream
                      letterSpacing: '8px',
                      marginTop: '40px',
                      textTransform: 'uppercase',
                    },
                    children: 'N A Z R A T',
                  },
                },
              ],
            },
          },
        ],
      },
    };

    return new ImageResponse(html as any, {
      width: 1200,
      height: 630,
      headers: {
        'Cache-Control': 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400',
      },
    });
  } catch (e: any) {
    console.error(e);
    return new Response('Failed to generate image', { status: 500 });
  }
};
