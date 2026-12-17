<script setup>
import ThemeToggle from "../ThemeToggle.vue";
</script>

<template>
  <header class="shop-header">
    <div class="shop-header__inner">
      <div class="shop-brand">
        <router-link to="/" class="shop-brand__home" aria-label="返回博客首页">Wynne</router-link>
        <span class="shop-brand__sep" aria-hidden="true">/</span>
        <router-link to="/shop" class="shop-brand__section">商城</router-link>
      </div>
      <nav class="shop-nav" aria-label="商城导航">
        <router-link to="/shop" class="shop-nav__link" exact-active-class="shop-nav__link--active">额度</router-link>
        <router-link to="/shop/orders" class="shop-nav__link" active-class="shop-nav__link--active">订单查询</router-link>
        <router-link to="/shop/help" class="shop-nav__link" exact-active-class="shop-nav__link--active">帮助</router-link>
        <router-link to="/relay" class="shop-nav__link">中转站</router-link>
      </nav>
      <ThemeToggle />
    </div>
  </header>
</template>
