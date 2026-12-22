# Test images

## `standing_pilot.jpg`

The photograph the still detector's tests run on: one person, with the whole figure and the face in view, in a film
still's 16:9 shape.

- **Source:** NASA image
  [GRC-2025-C-02689](https://images.nasa.gov/details/GRC-2025-C-02689), taken at NASA's Glenn Research Center on
  April 17, 2025. It shows research pilot Jeremy Johnson
- **Credit:** NASA/Sara Lowthian-Hanna
- **Why it is in the public domain:** it is a work of the United States government, made by NASA, and NASA's
  [media guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/) say its images generally aren't subject
  to copyright in the United States. Its use here implies no endorsement by NASA or the person shown
- **Changes:** cropped to columns 292 to 1679 and rows 401 to 1181 of NASA's 1920×1280 file, then resized to 640×360

The eye point and the figure's box in the tests were measured by eye on the photograph, not read from the detector.

A replacement needs the figure to fill most of the height of a wide image. The person network's boxes reach 448px at
most in its 640px input, so it can't hold a figure that fills a portrait photograph, and it scores small figures
poorly.
