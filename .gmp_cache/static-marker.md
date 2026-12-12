# Add a Marker to a Map (Maps Static API)

## Overview

The Maps Static API allows you to place one or more markers (map pins) onto a
static map image at specified locations using the `markers` URL parameter.

When you include the `markers` parameter in your request:

-   **Implicit Positioning:** You do not need to specify the normally required
    `center` and `zoom` parameters. If omitted, the Maps Static API server
    automatically calculates the appropriate center and zoom level to ensure all
    supplied markers are visible with generous margins.
-   **Multiple Styles:** All markers defined within a single `markers` parameter
    must share the same visual style. To display markers with different styles
    (e.g., different colors, sizes, labels, or custom icons), append multiple
    `markers` parameters to your URL.

--------------------------------------------------------------------------------

## Marker Parameter Syntax

The `markers` parameter takes a set of value assignments (marker descriptors)
separated by the pipe character (`|`). Because the pipe character is reserved in
URLs, you **must URL-encode `|` as `%7C`** in your final HTTP requests.

### Format Structure

```text
markers=markerStyles|markerLocation1|markerLocation2|...
```

> **Important Ordering Rule:** Style descriptors must always appear *before*
> location descriptors within a `markers` parameter. Once the Maps Static API
> server encounters a location in the descriptor, all subsequent pipe-separated
> values in that parameter are interpreted as locations.

--------------------------------------------------------------------------------

## Configuration Options

### 1. Marker Styles (`markerStyles`)

Zero or more visual attributes separated by pipes (`|` / `%7C`).

*   **`size`** *(optional)*: Specifies the size of the marker from the set
    `{tiny, mid, small}`. If omitted, the marker renders at its default (normal)
    size.
*   **`color`** *(optional)*: Specifies a 24-bit hex color (e.g.,
    `color:0xFFFFCC`) or a predefined color from the set
    `{black, brown, green, purple, yellow, blue, gray, orange, red, white}`.
    *   *Constraint:* 32-bit hex color values (alpha transparency) are **not**
        supported for markers.
*   **`label`** *(optional)*: Specifies a single **uppercase** alphanumeric
    character from the set `{A-Z, 0-9}`.
    *   *Constraint:* Only `default` (normal) and `mid` sized markers can
        display a `label`. If you specify `size:tiny` or `size:small`, the
        `label` parameter is ignored.
*   **`scale`** *(optional)*: Multiplies the marker image size to produce
    higher-resolution markers for high-DPI displays. Accepted values are `1`
    (default), `2`, and `4`. Use this in conjunction with the map's main `scale`
    parameter.

### 2. Custom Icons (`icon` & `anchor`)

Instead of standard Google map pins, you can render custom images.

*   **`icon`**: Specifies the URL of a custom icon image (e.g.,
    `icon:https://example.com/icon.png`). The icon URL must be properly
    URL-encoded.
    *   *Supported Formats:* PNG (recommended), JPEG, or GIF.
    *   *Size Limit:* Up to 4096 pixels maximum (e.g., 64x64 for square images).
        If paired with `scale:2`, the source image can be larger as long as it
        reduces to under 4096 pixels after scaling is applied.
    *   *Unique Icon Limit:* You can use up to **5 unique custom icons** per
        request. However, each unique icon can be applied to multiple locations.
*   **`anchor`** *(optional)*: Sets how the custom icon is positioned relative
    to the marker's geographic coordinate. By default, the anchor is the
    `bottom` center of the icon image.
    *   *Predefined values:* `top`, `bottom`, `left`, `right`, `center`,
        `topleft`, `topright`, `bottomleft`, `bottomright`.
    *   *Custom X,Y coordinates:* Specify an `x,y` pixel point of the icon
        (e.g., `anchor:10,5`).

### 3. Marker Locations (`markerLocation`)

One or more geographic locations separated by pipes (`|` / `%7C`).

*   **Latitude/Longitude Coordinates**: Comma-separated numerical values up to 6
    decimal places of precision (e.g., `40.714728,-73.998672`). Latitudes must
    be between `-90` and `90`, and longitudes between `-180` and `180`.
*   **Addresses**: Human-readable address strings, postal codes, or place names
    (e.g., `City+Hall,New+York,NY` or `11211`). Addresses must be URL-encoded
    (replace spaces with `+` or `%20`).
    *   *Geocoding Limit:* Requests are limited to a maximum of **15 geocoded
        locations** (such as human-readable address strings). This limit does
        not apply to locations specified via latitude/longitude coordinates.

--------------------------------------------------------------------------------

## Implementation Examples

### Example 1: Multiple Locations with a Shared Style

This example places three blue markers labeled "S" across three Brooklyn zip
codes using a single `markers` parameter.

```html
<img
  src="https://maps.googleapis.com/maps/api/staticmap?center=Williamsburg,Brooklyn,NY&zoom=13&size=400x400&markers=color:blue%7Clabel:S%7C11211%7C11206%7C11222&key=YOUR_API_KEY&signature=YOUR_SIGNATURE&solution_id=gmp_git_agentskills_v1"
  alt="Map of Williamsburg with three markers"
  width="400"
  height="400"
/>
```

### Example 2: Multiple Markers with Different Styles

To display markers with distinct styles, pass multiple `markers` parameters.
This example defines:

1.  A blue normal-sized marker labeled "S" at specific coordinates.
2.  A tiny green marker (no label) at "Delta Junction, AK".
3.  A mid-sized yellow (`0xFFFF00`) marker labeled "C" at "Tok, AK".

```html
<img
  src="https://maps.googleapis.com/maps/api/staticmap?center=63.259591,-144.667969&zoom=6&size=400x400&markers=color:blue%7Clabel:S%7C62.107733,-145.541936&markers=size:tiny%7Ccolor:green%7CDelta+Junction,AK&markers=size:mid%7Ccolor:0xFFFF00%7Clabel:C%7CTok,AK&key=YOUR_API_KEY&signature=YOUR_SIGNATURE&solution_id=gmp_git_agentskills_v1"
  alt="Map of Alaska with differently styled markers"
  width="400"
  height="400"
/>
```

### Example 3: Implicit Positioning (Auto-Center & Auto-Zoom)

By omitting the `center` and `zoom` parameters, the Maps Static API
automatically calculates the optimal bounding box and zoom level to fit San
Francisco, Oakland, and San Jose on the map.

```html
<img
  src="https://maps.googleapis.com/maps/api/staticmap?size=512x512&maptype=roadmap&markers=size:mid%7Ccolor:red%7CSan+Francisco,CA%7COakland,CA%7CSan+Jose,CA&key=YOUR_API_KEY&signature=YOUR_SIGNATURE&solution_id=gmp_git_agentskills_v1"
  alt="Bay Area map with implicit positioning"
  width="512"
  height="512"
/>
```

### Example 4: Custom Icons with Anchors

This example uses custom icon URLs and positions them using both pixel
coordinate anchors (`anchor:32,10`) and predefined alignment anchors
(`anchor:topleft`, `anchor:topright`).

```html
<img
  src="https://maps.googleapis.com/maps/api/staticmap?size=600x400&markers=anchor:32,10%7Cicon:https://goo.gl/5y3S82%7CCanberra+ACT&markers=anchor:topleft%7Cicon:http://tinyurl.com/jrhlvu6%7CMelbourne+VIC&markers=anchor:topright%7Cscale:2%7Cicon:https://goo.gl/1oTJ9Y%7CSydney+NSW&key=YOUR_API_KEY&signature=YOUR_SIGNATURE&solution_id=gmp_git_agentskills_v1"
  alt="Map of Australia with custom icons"
  width="600"
  height="400"
/>
```

### Example 5: Programmatic URL Construction (JavaScript)

When constructing Maps Static API URLs dynamically, ensure all special
characters (such as pipes `|` and spaces in addresses) are properly encoded.

```javascript
function buildStaticMapWithMarkersUrl(apiKey) {
  const baseUrl = "https://maps.googleapis.com/maps/api/staticmap";

  // Define marker descriptors (styles first, then locations)
  const redMarkers = [
    "size:mid",
    "color:red",
    "label:A",
    "San Francisco, CA",
    "Oakland, CA"
  ].join("|");

  const blueMarker = [
    "color:0x0000FF",
    "label:B",
    "37.338208,-121.886329" // San Jose coordinates
  ].join("|");

  const params = new URLSearchParams({
    size: "600x400",
    scale: "2",
    maptype: "roadmap",
    key: apiKey,
    solution_id: "gmp_git_agentskills_v1"
  });

  // Append multiple 'markers' parameters (URLSearchParams automatically encodes '|' to '%7C')
  params.append("markers", redMarkers);
  params.append("markers", blueMarker);

  return `${baseUrl}?${params.toString()}`;
}
```

--------------------------------------------------------------------------------

## Constraints & Best Practices

1.  **URL Encoding**: Always encode the pipe delimiter (`|`) as `%7C` and spaces
    in addresses as `+` or `%20`.
2.  **URL Length Limit**: Total Maps Static API URL length is restricted to
    **16,384 characters**.
3.  **Off-Map Markers**: If you explicitly supply `center` and `zoom` parameters
    and a marker's location falls outside that viewport, the marker will not
    appear in the constructed image. Remove `center` and `zoom` to use implicit
    positioning if all markers must be guaranteed visible.
4.  **HTTPS**: Always load Maps Static API images over `https://` to avoid
    mixed-content browser security alerts and to protect sensitive user location
    data.
5.  **Digital Signatures**: While `key` is required, appending a `signature`
    parameter is strongly recommended to verify that requests using your API key
    are authorized.
