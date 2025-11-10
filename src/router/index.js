import {createRouter, createWebHistory } from 'vue-router'

const Home = ()=>import('../view/home.vue')
const MapView = ()=>import('../view/map.vue')


const routes = [
    {path:'/',name:'home',component:Home},
    {path:'/map',name:'map',component:MapView}
]

export const router = createRouter({
    history:createWebHistory(),
    routes
})