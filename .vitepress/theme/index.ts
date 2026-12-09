import type { Theme } from 'vitepress';
import Layout from './Layout.vue';
import './style.css';
import ProtocolSketch from './sketch/ProtocolSketch.vue';

type GoatCounter = { count: (vars: { path: string }) => void };

export default {
  Layout,
  enhanceApp({ app, router }) {
    app.component('ProtocolSketch', ProtocolSketch);
    if (typeof window === 'undefined') return;
    // count.js only sees the first page load; VitePress navigates client-side after that.
    // This hook doesn't fire for the initial load, so nothing is counted twice.
    router.onAfterRouteChange = (href) => {
      const gc = (window as unknown as { goatcounter?: GoatCounter }).goatcounter;
      gc?.count?.({ path: new URL(href, location.origin).pathname });
    };
  },
} satisfies Theme;
