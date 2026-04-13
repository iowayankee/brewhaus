<template>
  <ion-page>
    <ion-header :translucent="true">
      <ion-toolbar>
        <ion-title>Welcome to BrewHaus! </ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content :fullscreen="true">
      <ion-refresher slot="fixed" @ionRefresh="refresh($event)">
        <ion-refresher-content></ion-refresher-content>
      </ion-refresher>

      <ion-header collapse="condense">
        <ion-toolbar>
          <ion-title size="large">What are breweries?</ion-title>
        </ion-toolbar>
      </ion-header>

      <!-- Link to dedicated Search page -->
      <div class="nav-to-search">
        <ion-button router-link="/search" expand="block">
          Let's Search for Breweries!
        </ion-button>
      </div>

      <!-- Local filter through results -->
      <ion-searchbar
        placeholder="Filter breweries"
        :value="query"
        @ionInput="onFilterInput"
        debounce="100"
        show-clear-button="always"
      ></ion-searchbar>

      <ion-list inset>
        <ion-item v-for="(b, index) in filteredBreweries" :key="b.id" :routerLink="'/brewery/' + b.id" :detail="true">
          <ion-label>
            <h2>{{ b.name }}</h2>
            <p><span aria-label="brewery type" class="brewery-type">{{ b.brewery_type }}</span> - {{ b.city }}, {{ b.state }} </p>
          </ion-label>
        </ion-item>
      </ion-list>

      <!-- Pagination Madness: Load next 50! -->
      <div class="pagination-container">
        <ion-button
          v-if="hasMore"
          :disabled="loading"
          expand="block"
          @click="loadMore"
        >
          {{ loading ? 'Loading…' : 'Find more breweries!' }}
        </ion-button>
      </div>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import {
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
import { computed, onMounted, ref } from 'vue';
import { storeToRefs } from 'pinia';
import { useBreweriesStore } from '@/stores/breweries';

// Use our friend Pinia for breweries -> manage that state!
const breweriesStore = useBreweriesStore();
const { breweries, loading, hasMore } = storeToRefs(breweriesStore);

// Local filter input for our results
const query = ref('');
const filteredBreweries = computed(() => {
  const q = query.value.trim().toLowerCase();
  if (!q) return breweries.value;
  return breweries.value.filter((b) => {
    const name = (b.name || '').toLowerCase();
    const type = (b.brewery_type || '').toLowerCase();
    return (
      name.indexOf(q) !== -1 ||
      type.indexOf(q) !== -1
    );
  });
});

const onFilterInput = (ev: CustomEvent) => {
  query.value = (ev as any).detail?.value ?? '';
};

// API search input state, because why not?
const apiQuery = ref('');

const loadMore = async () => {
  try {
    await breweriesStore.fetchNextPage(apiQuery.value);
  } catch (e) {
    console.error('Load more failed: womp womp', e);
  }
};

onMounted(() => {
  // Attempt to get current location and store it in Pinia
  breweriesStore.getCurrentLocation().then((pos) => {
    console.log('Location captured! :', breweriesStore.location, pos?.coords);
  }).catch((err) => {
    console.warn('BrewHaus could not obtain location, oops', err);
  });

  // Fetch our breweries leveraging the SINGLE SOURCE OF TRUTH
  breweriesStore.fetchBreweries().then(() => {
    console.log('Breweries in store:', breweries.value);
  }).catch((err) => {
    console.error('Failed to fetch breweries:', err);
  });
});

const refresh = async (ev: CustomEvent) => {
  try {
    await breweriesStore.fetchBreweries(apiQuery.value);
  } finally {
    // Complete the refresher- damn the torpedoes
    ev.detail.complete();
  }
};
</script>


<style lang="scss" scoped>
// Styles specific to HomePage.vue
/* Force black background and white text for this page */
.ion-page {
  background: #000;
  color: #fff;
}
ion-content {
  --background: #000;
  --ion-text-color: #fff;
  color: #fff;
}
/* Header theming: saddlebrown background with white text */
ion-header,
ion-toolbar {
  --background: saddlebrown;
  --color: #fff;
  background: saddlebrown;
  color: #fff;
}
ion-searchbar {
  margin: 8px 12px;
  --background: #111;
  --color: #fff;
  --placeholder-color: rgba(255, 255, 255, 0.6);
  --icon-color: rgba(255, 255, 255, 0.6);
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

ion-item,
ion-item a {
  --inner-padding-end: 12px;
  --padding-start: 12px;
  --color: #f1f1f1; /* light text inside item */
  background: #000; /* black background */
  color: #f1f1f1; /* ensure slotted text is light */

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
