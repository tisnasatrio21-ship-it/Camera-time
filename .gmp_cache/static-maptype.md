# Change the Map Type

## Overview

The Maps Static API allows you to specify the visual representation of the
generated map image using the `maptype` URL parameter. You can request standard
roadmaps, satellite imagery, physical relief terrain maps, or a hybrid
combination of satellite imagery and road overlays.

## Prerequisites

Before changing the map type, ensure you have a valid Maps Static API request
URL containing:

-   **Base URL**: `https://maps.googleapis.com/maps/api/staticmap`
-   **Location Parameters**: `center` and `zoom` (required unless `markers`,
    `path`, or `visible` parameters are present).
-   **Dimensions**: `size` (e.g., `400x400`).
-   **Authentication**: `key` (your Google Maps Platform API key) and optionally
    `signature`.

## Supported Map Types

Configure the `maptype` parameter in your request URL using one of the following
values:

Value       | Description
:---------- | :----------
`roadmap`   | **(Default)** Specifies a standard roadmap image, as normally shown on the Google Maps website. If no `maptype` value is specified, the API serves `roadmap` tiles by default.
`satellite` | Specifies a satellite photographic image.
`terrain`   | Specifies a physical relief map image, showing terrain elevation and vegetation.
`hybrid`    | Specifies a hybrid of the satellite and roadmap image, overlaying a transparent layer of major streets and place names on top of the satellite image.

## Implementation

To change the map type, append `&maptype=VALUE` to your Maps Static API request
URL.

### 1. Roadmap vs. Terrain

Use `maptype=roadmap` for standard street navigation views and `maptype=terrain`
to highlight physical relief and vegetation.

**Roadmap Request URL:**
`https://maps.googleapis.com/maps/api/staticmap?center=40.714728,-73.998672&zoom=12&size=400x400&maptype=roadmap&key=YOUR_API_KEY&signature=YOUR_SIGNATURE&solution_id=gmp_git_agentskills_v1`

**Terrain Request URL:**
`https://maps.googleapis.com/maps/api/staticmap?center=40.714728,-73.998672&zoom=12&size=400x400&maptype=terrain&key=YOUR_API_KEY&signature=YOUR_SIGNATURE&solution_id=gmp_git_agentskills_v1`

### 2. Satellite vs. Hybrid

Use `maptype=satellite` for raw aerial imagery and `maptype=hybrid` to combine
satellite imagery with prominent roadmap features (streets and labels).

**Satellite Request URL:**
`https://maps.googleapis.com/maps/api/staticmap?center=40.714728,-73.998672&zoom=12&size=400x400&maptype=satellite&key=YOUR_API_KEY&signature=YOUR_SIGNATURE&solution_id=gmp_git_agentskills_v1`

**Hybrid Request URL:**
`https://maps.googleapis.com/maps/api/staticmap?center=40.714728,-73.998672&zoom=12&size=400x400&maptype=hybrid&key=YOUR_API_KEY&signature=YOUR_SIGNATURE&solution_id=gmp_git_agentskills_v1`

### 3. Embedding in HTML

Embed the configured URL directly into an HTML `<img>` tag's `src` attribute:

```html
<img
  src="https://maps.googleapis.com/maps/api/staticmap?center=40.714728,-73.998672&zoom=12&size=400x400&maptype=hybrid&key=YOUR_API_KEY&signature=YOUR_SIGNATURE&solution_id=gmp_git_agentskills_v1"
  alt="Hybrid Map of Manhattan"
  width="400"
  height="400"
/>
```

### 4. Dynamic URL Construction (JavaScript)

When building the URL programmatically, use `URLSearchParams` to safely append
the `maptype` and other parameters:

```javascript
function getStaticMapUrl(apiKey, mapType = 'roadmap') {
  const baseUrl = 'https://maps.googleapis.com/maps/api/staticmap';
  const params = new URLSearchParams({
    center: '40.714728,-73.998672',
    zoom: '12',
    size: '400x400',
    maptype: mapType, // 'roadmap', 'satellite', 'terrain', or 'hybrid'
    key: apiKey,
    solution_id: 'gmp_git_agentskills_v1'
  });

  return `${baseUrl}?${params.toString()}`;
}

// Example usage:
const imgElement = document.getElementById('static-map');
imgElement.src = getStaticMapUrl('YOUR_API_KEY', 'terrain');
```

## Troubleshooting & Best Practices

-   **Blank Images at High Zoom Levels**: Not all zoom levels appear at all
    locations on the earth, particularly for `satellite`, `hybrid`, and
    `terrain` views where granular data varies by region. If you send a request
    for a zoom level at which no map tiles exist, the Maps Static API will
    return a blank image.
-   **HTTPS Requirement**: Always load Maps Static API images over `https://` if
    your website is accessed over HTTPS to avoid mixed-content browser security
    alerts.
-   **URL Encoding**: Ensure all parameters (especially `center` or `markers`
    when using string addresses alongside `maptype`) are properly URL-encoded
    before making the request.
