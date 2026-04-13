<template>
  <ion-page>
    <ion-header :translucent="true">
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button default-href="/home"></ion-back-button>
        </ion-buttons>
        <ion-title>{{ headerTitle }}</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content :fullscreen="true">
      <ion-refresher slot="fixed" @ionRefresh="doRefresh($event)">
        <ion-refresher-content></ion-refresher-content>
      </ion-refresher>

      <div class="ion-padding">
        <template v-if="loading">
          <ion-skeleton-text animated style="width: 60%; height: 24px;"></ion-skeleton-text>
          <ion-skeleton-text animated style="width: 90%; height: 16px; margin-top: 12px;"></ion-skeleton-text>
          <ion-skeleton-text animated style="width: 80%; height: 16px; margin-top: 8px;"></ion-skeleton-text>
        </template>

        <template v-else-if="error">
          <ion-text color="danger">{{ error }}</ion-text>
        </template>

        <template v-else-if="brewery">
          <ion-list inset>
            <ion-item>
              <ion-label>
                <h1 class="title" aria-label="brewery title">{{ brewery.name }}</h1>
                <p>Type: <span class="brewery-type">{{ brewery.brewery_type || 'unknown' }}</span></p>
              </ion-label>
            </ion-item>

            <ion-item v-if="brewery.city || brewery.state || brewery.postal_code || brewery.country">
              <ion-label>
                <h2 aria-label="brewery address">Address</h2>
                <p>
                  {{ brewery.street || '' }}
                  <br>
                  <template v-if="brewery.city">{{ brewery.city }}, {{ brewery.state }} </template>
                  <br>
                  <template v-if="brewery.postal_code">{{ brewery.postal_code }}</template>
                  <br>
                  <template v-if="brewery.country">{{ brewery.country }}</template>
                </p>
              </ion-label>
            </ion-item>

            <!-- Rough distance from you to this fine brewery- it's pretty accurate, but not perfect -->
            <ion-item v-if="distanceKm != null">
              <ion-label>
                <h2 aria-label="brewery distance from you">Distance from you</h2>
                <p>
                  {{ distanceMi?.toFixed(1) }} mi ({{ distanceKm?.toFixed(1) }} km)
                </p>
              </ion-label>
            </ion-item>
            <ion-item v-else>
              <ion-label>
                <h2>Distance from you</h2>
                <p>Not available</p>
              </ion-label>
            </ion-item>

            <ion-item v-if="brewery.phone">
              <ion-label>
                <h2 aria-label="brewery phone number">Phone</h2>
                <p>{{ formatPhone(brewery.phone) }}</p>
              </ion-label>
            </ion-item>

            <ion-item v-if="brewery.website_url">
              <ion-label>
                <h2 aria-label="brewery website">Website</h2>
                <p>
                  <a :href="brewery.website_url" target="_blank" rel="noopener">{{ brewery.website_url }}</a>
                </p>
              </ion-label>
            </ion-item>

          </ion-list>

          <!-- Website preview image at the bottom -->
          <div class="website-preview" v-if="previewImageUrl">
            <h2 class="preview-title" aria-label="brewery image">A peek at their website</h2>
            <img :src="previewImageUrl" alt="Brewery website preview" @error="onPreviewError" />
          </div>
          <div class="website-preview" v-else>
            <h2 class="preview-title" aria-label="brewery image">A scene from {{ brewery.name }}</h2>
            <img :src="fallbackImageUrl" alt="Brewery photo placeholder" />
          </div>
        </template>
      </div>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { onMounted, ref, computed } from 'vue';
import { useRoute } from 'vue-router';
import ky from 'ky';
import {
  IonBackButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonItem,
  IonLabel,
  IonList,
  IonPage,
  IonRefresher,
  IonRefresherContent,
  IonSkeletonText,
  IonText,
  IonTitle,
  IonToolbar,
} from '@ionic/vue';
import type { Brewery } from '@/stores/breweries';
import { useBreweriesStore } from '@/stores/breweries';
import { storeToRefs } from 'pinia';

const route = useRoute();
const id = route.params.id as string;

const brewery = ref<Brewery | null>(null);
const loading = ref(false);
const error = ref<string | null>(null);

const headerTitle = computed(() => brewery.value?.name || 'Brewery');

const breweriesStore = useBreweriesStore();
const { location } = storeToRefs(breweriesStore);

// Let's use Haversine! Distance in between two coordinates (km and mi)
function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371; // Earth radius in km- i measured it!
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// Parse coordinates safely (SAFELY!) from strings
const distanceKm = computed<number | null>(() => {
  const bLat = brewery.value?.latitude != null ? parseFloat(String(brewery.value.latitude)) : NaN;
  const bLon = brewery.value?.longitude != null ? parseFloat(String(brewery.value.longitude)) : NaN;
  const uLat = location.value?.lat != null ? parseFloat(String(location.value.lat)) : NaN;
  const uLon = location.value?.lon != null ? parseFloat(String(location.value.lon)) : NaN;
  if ([bLat, bLon, uLat, uLon].some((v) => Number.isNaN(v))) return null;
  return haversineKm(uLat, uLon, bLat, bLon);
});

const distanceMi = computed<number | null>(() => (distanceKm.value == null ? null : distanceKm.value * 0.621371));

// Let's get a preview of the brewery's website!
const showPreview = ref(true);
const previewImageUrl = computed<string | ''>(() => {
  const site = brewery.value?.website_url?.trim();
  if (!site || !showPreview.value) return '';
  // Use thum.io to render a screenshot preview of the website
  const target = site.startsWith('http') ? site : `https://${site}`;
  return `https://image.thum.io/get/width/1000/crop/1200/${encodeURIComponent(target)}`;
});

// String hash to generate a deterministic numeric seed from brewery id
function hashCode(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h << 5) - h + str.charCodeAt(i);
    h |= 0; // Convert to 32bit integer
  }
  return h;
}

// Fallback image when no website preview is available
const fallbackImageUrl = computed<string>(() => {
  const seed = brewery.value?.id ? Math.abs(hashCode(brewery.value.id)) : 42;
  // Use a brewery-themed random image; lock makes it deterministic per brewery
  return `https://loremflickr.com/1200/800/brewery,beer,bar?lock=${seed}`;
});

function onPreviewError() {
  // Hide the preview if the external service fails or CORS prevents loading
  showPreview.value = false;
}

const fetchBrewery = async () => {
  loading.value = true;
  error.value = null;
  try {
    const data = await ky
      .get(`https://api.openbrewerydb.org/v1/breweries/${encodeURIComponent(id)}`)
      .json<Brewery>();
    brewery.value = data;
  } catch (e: any) {
    console.error('[BreweryDetail] Fetch error:', e);
    error.value = e?.message || 'Failed to load brewery. Fail!';
  } finally {
    loading.value = false;
  }
};

const doRefresh = async (ev: CustomEvent) => {
  try {
    await fetchBrewery();
  } finally {
    (ev as any).detail.complete();
  }
};

function formatPhone(p?: string | null) {
  if (!p) return '';
  const digits = p.replace(/\D/g, '');
  if (digits.length === 10) {
    return `(${digits.slice(0,3)}) ${digits.slice(3,6)}-${digits.slice(6)}`;
  }
  return p;
}

onMounted(async () => {
  await fetchBrewery();
  try {
    if (!location.value?.lat || !location.value?.lon) {
      await breweriesStore.getCurrentLocation();
    }
  } catch (e) {
    console.warn('[BreweryDetail] Could not get location:', e);
  }
});
</script>

<style scoped>
/* Page-specific theming: saddlebrown background with white text */
.ion-page {
  background: saddlebrown;
  color: #fff;
}

ion-content {
  --background: saddlebrown;
  --ion-text-color: #fff;
  color: #fff;
}

/* Make header/toolbar match the page theme */
ion-header, ion-toolbar {
  --background: saddlebrown;
  --color: #fff;
  background: saddlebrown;
  color: #fff;
}

/* Let the list inherit the page background */
ion-list {
  background: transparent;
}

/* Override global ion-item theme within this page to match saddlebrown background */
ion-item,
ion-item a {
  --background: saddlebrown;
  --color: #fff;
  background: saddlebrown; /* fallback for host */
  color: #fff;             /* ensure slotted text is white */
}

/* Ensure links inside labels are readable on saddlebrown bg */
a {
  color: #fff;
}

.title {
  margin: 0;
  font-weight: 700;
}
.sc-ion-label-md,
.sc-ion-label-md-s {
  h2 {
    margin: 1rem 0 0.5rem;
    font-size: 1.2rem;
    font-weight: 600;
  }
  & > p {
    margin: 0 1.5rem;
    color: white !important;
  }
}


.website-preview {
  margin: 16px 8px 24px;
  padding: 12px;
  background: rgba(0,0,0,0.15);
  border-radius: 8px;
  text-align: center;
}
.website-preview img {
  display: block;
  max-width: 100%;
  height: auto;
  border-radius: 6px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.35);
}
.preview-title {
  margin: 0 0 8px;
  font-size: 1.1rem;
  font-weight: 600;
}
.brewery-type {
  font-weight: 600;
  background: rosybrown;
  padding: .2rem .5rem;
  border-radius: .5rem;
  color: var(--ion-color-light);
}
p {
  color: var(--ion-color-light) !important;
}
</style>
