import { createRouter, createWebHistory } from 'vue-router';
import Home from '../views/Homepage.vue';
import Login from '../views/auth/Login.vue';
import Signup from '../views/auth/Signup.vue';
import NotFound from '../components/common/NotFound.vue';
import Showcase from '../views/Showcase.vue';
import Download from '../views/Download.vue';
import AdminPanel from '../views/admin/AdminPanel.vue';
import MapImageReview from '../views/admin/MapImageReview.vue';
import authUtils from '../utils/auth';
import Profile from '../views/Profile.vue';
import Settings from '../views/user/Settings.vue';

const routes = [
    {
        path: '/',
        name: 'Home',
        component: Home,
    },
    {
        path: '/profile/:username',
        name: 'Profile',
        component: Profile,
    },
    {
        path: '/login',
        name: 'Login',
        component: Login,
    },
    {
        path: '/signup',
        name: 'Signup',
        component: Signup,
    },
    {
        path: '/map-creator',
        name: 'Map Creator',
        component: Showcase,
    },
    {
        path: '/download',
        name: 'Download',
        component: Download,
    },
    {
        path: '/admin',
        name: 'Admin',
        component: AdminPanel,
        meta: { requiresAuth: true, isAdmin: true },
    },
    {
        path: '/user/settings',
        name: 'Settings',
        component: Settings,
        meta: { requiresAuth: true },
    },
    {
        path: '/map-image-review',
        name: 'Map Image Review',
        component: MapImageReview,
        // I think it's fine to have this page be fully public (although not publicly linked) because it doesn't expose any sensitive information.
        // it serves a moderation purpose but there isn't really any reason to make it admin or login only.
        //meta: { requiresAuth: true },
    },
    {
        path: '/:catchAll(.*)',
        name: 'NotFound',
        component: NotFound,
    },
];

const router = createRouter({
    history: createWebHistory(),
    routes,
});

// Navigation Guard
router.beforeEach(async (to, from, next) => {
    const isAuthenticated = await authUtils.isLoggedIn(); // Check if the user is logged in
    const isAdmin = isAuthenticated ? await authUtils.isAdmin() : false; // Check if the user is admin if authenticated

    if (to.meta.requiresAuth && !isAuthenticated) {
        next({ name: 'Login' }); // Redirect to login if not authenticated
    } else if (to.meta.isAdmin && !isAdmin) {
        next({ name: 'NotFound' }); // Redirect to NotFound if not admin
    } else {
        next();
    }
});

export default router;
