---
title: "Raspberry Pi Pico WH"
description: "A reading-order guide to the Pico introduction and the OLED project lessons."
summary: "Explore microcontrollers, then build and understand an OLED display."
curriculum: true
course_order: 1
exclude_from_articles: true
---

Connect code to the physical world through experiments, questions, and projects. Begin with the board introduction, then choose a project and follow its lessons in order.

<aside class="lesson-context" aria-label="Course status">The OLED project is still in progress. More Pico projects are on the way.</aside>

## Meet the Board

[**Raspberry Pi Pico WH**]({{< relref "/post/raspberry-pi-pico-wh.md" >}}) — What a microcontroller does, what you can build, the kit, an interactive pin guide, and editor resources.

## Project 1: The OLED Display

[**Project guide and roadmap**]({{< relref "/post/pico-oled-project.md" >}}) — Check the background knowledge, supplies, and wiring; see the full ten-phase plan.

1. [Meet the OLED]({{< relref "/post/meet-the-oled.md" >}}) — Connect the display, locate pixels, and draw your first text.
2. [Pictures as Data]({{< relref "/post/pictures-as-data.md" >}}) — Represent pictures with bits, bytes, binary, hex, and masks.
3. [Memory Organization]({{< relref "/post/pages-and-display-memory.md" >}}) — Practice a grid-to-list mapping, then find pixels in pages, bytes, and bits.
4. [The Frame Buffer]({{< relref "/post/the-frame-buffer.md" >}}) — Follow drawing into RAM, save a frame, and choose when to send it.
5. [Drawing Graphics]({{< relref "/post/drawing-graphics.md" >}}) — Fit shapes and character cells precisely, compose scenes, and animate frames.
   - **Optional project detour:** [The Endless Landscape]({{< relref "/post/the-endless-landscape.md" >}}) — Scroll through a larger world, verify a faster renderer, and bring your own artwork onto the OLED.
6. [The SSD1306 Driver]({{< relref "/post/the-ssd1306-driver.md" >}}) — Trace inherited methods, follow setup and transfers, and test the driver with a recording connection.

Later phases will explore communication and the controller, then build a small driver.
