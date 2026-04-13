<template>
  <ion-page>
    <ion-header :translucent="true">
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button default-href="/home"></ion-back-button>
        </ion-buttons>
        <ion-title>Searchin' for good Breweries</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content :fullscreen="true">
      <ion-refresher slot="fixed" @ionRefresh="onRefresh($event)">
        <ion-refresher-content></ion-refresher-content>
      </ion-refresher>

      <ion-searchbar
        placeholder="Find A Brewery"
        :value="apiQuery"
        @ionInput="onApiSearchInput"
        debounce="250"
        show-clear-button="always"
      ></ion-searchbar>

      <ion-list inset>
        <ion-item
          v-for="b in breweries"
          :key="b.id"
          :routerLink="'/brewery/' + b.id"
          :detail="true"
        >
          <ion-label>
            <h2>{{ b.name }}</h2>
            <p>{{ b.brewery_type || 'Unknown- must be amazing' }}<template v-if="b.city || b.state"> — {{ b.city }} {{ b.state }}</template></p>
          </ion-label>
        </ion-item>
      </ion-list>

      <div class="pagination-container">
        <ion-button
          v-if="hasMore"
          :disabled="loading"
          expand="block"
          @click="loadMore"
        >
          {{ loading ? 'Loading…' : 'Load next 50' }}
        </ion-button>
      </div>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import {
  IonBackButton,
  IonButtons,
  IonButton,
  IonContent,
  IonHeader,
  IonItem,
  IonLabel,
  IonList,
  IonPage,
  IonRefresher,
  IonRefresherContent,
  IonSearchbar,
  IonTitle,
  IonToolbar,
} from '@ionic/vue';
import { onMounted, ref } from 'vue';
import { useBreweriesStore } from '@/stores/breweries';
import { storeToRefs } from 'pinia';

const breweriesStore = useBreweriesStore();
const { breweries, loading, hasMore } = storeToRefs(breweriesStore);

const apiQuery = ref('');
let debounceHandle: any = null;

const performSearch = async () => {
  try {
    await breweriesStore.fetchBreweries(apiQuery.value);
  } catch (e) {
    console.error('fetchBreweries failed, sad', e);
  }
};

const onApiSearchInput = (ev: CustomEvent) => {
  apiQuery.value = (ev as any).detail?.value ?? '';
  if (debounceHandle) clearTimeout(debounceHandle);
  debounceHandle = setTimeout(performSearch, 500);
};

const loadMore = async () => {
  try {
    await breweriesStore.fetchNextPage(apiQuery.value);
  } catch (e) {
    console.error('fetchNextPage failed, must be no more breweries', e);
  }
};

const onRefresh = async (ev: CustomEvent) => {
  try {
    await performSearch();
  } finally {
    (ev as any).detail.complete();
  }
};

onMounted(async () => {
  // If user lands without typing yet, load the first page of default list
  await breweriesStore.fetchBreweries('');
});
</script>

<style scoped lang="scss">
/* Use a dark theme similar to HomePage for consistency */
.ion-page {
  background: #000;
  color: #fff;
}
ion-content {
  --background: #000;
  --ion-text-color: #fff;
  color: #fff;
}

ion-header, ion-toolbar {
  --background: saddlebrown;
  --color: #fff;
  background: saddlebrown;
  color: #fff;
}

ion-searchbar {
  margin: 8px 12px;
  --background: #111;
  --color: #fff;
  --placeholder-color: rgba(255,255,255,0.6);
  --icon-color: rgba(255,255,255,0.6);
}

.pagination-container {
  padding: 12px;
  display: flex;
  justify-content: center;
}

ion-list {
  background: saddlebrown;
  margin: 0 8px 16px;
}

ion-item, ion-item a {
  --inner-padding-end: 12px;
  --padding-start: 12px;
  --color: #f1f1f1;
  background: #000;
  color: #f1f1f1;

  h2 {
    margin: 0 0 4px;
    font-weight: 600;
  }

  p {
    margin: 0;
    color: var(--ion-color-medium);
    font-size: 0.9rem;
  }
}
</style>
