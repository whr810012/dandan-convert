import { createRouter, createWebHistory } from 'vue-router'
import ConvertPage from './pages/ConvertPage.vue'
import type { ConvertKind } from './convert/kinds'

export const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', redirect: '/image' },
    { path: '/image', component: ConvertPage, meta: { kind: 'image' satisfies ConvertKind } },
    { path: '/video', component: ConvertPage, meta: { kind: 'video' satisfies ConvertKind } },
    { path: '/audio', component: ConvertPage, meta: { kind: 'audio' satisfies ConvertKind } },
    { path: '/pdf', component: ConvertPage, meta: { kind: 'pdf' satisfies ConvertKind } },
  ],
})
