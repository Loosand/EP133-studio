# Third-party notices

**EP-133 Studio**'s own code is under the MIT licence in [LICENSE](LICENSE). It builds upon the open-source projects below.

## mcp-koii (Upstream Foundation)

**EP-133 Studio** evolved from [benjaminr/mcp-koii](https://github.com/benjaminr/mcp-koii)
(`koii studio`), including the original MCP server architecture, compact drum/melodic notation parser,
hardware SysEx integration, and 46.875 kHz sound synthesis engine, under the MIT licence:

```
MIT License

Copyright (c) 2025 Benjamin Rowell
```

## ep-series-sysex

`koii_studio/files.py` talks to the EP-133's file system (the sample library, projects and
pads) following the protocol reverse-engineered in
[kmorrill/ep-series-sysex](https://github.com/kmorrill/ep-series-sysex), including its
safety rules and its verified write sequence. That project is under the MIT licence:

```
MIT License

Copyright (c) 2026 Kevin Morrill

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Libraries

Installed separately (see `requirements.txt`), each under its own licence:
[mido](https://github.com/mido/mido) (MIT),
[python-rtmidi](https://github.com/SpotlightKid/python-rtmidi) (MIT),
[MCP Python SDK](https://github.com/modelcontextprotocol/python-sdk) (MIT),
[NumPy](https://numpy.org/) (BSD) and [SciPy](https://scipy.org/) (BSD).

## NumPy-compatible sound generation

The Rust sound engine adapts NumPy's seed mixing and normal Ziggurat tables to preserve
the existing sound output. The NumPy portions use the BSD 3-Clause licence.
[NumPy source](https://github.com/numpy/numpy/tree/v2.5.5/numpy/random)

```text
Copyright (c) 2005-2025, NumPy Developers.
All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are
met:

    * Redistributions of source code must retain the above copyright
       notice, this list of conditions and the following disclaimer.

    * Redistributions in binary form must reproduce the above
       copyright notice, this list of conditions and the following
       disclaimer in the documentation and/or other materials provided
       with the distribution.

    * Neither the name of the NumPy Developers nor the names of any
       contributors may be used to endorse or promote products derived
       from this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS
"AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT
LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR
A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT
OWNER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT
LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE,
DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY
THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
(INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```

The PCG64 implementation follows the PCG XSL RR 128/64 algorithm by Melissa O’Neill,
copyright 2014 Melissa O’Neill. NumPy's C implementation also credits Robert Kern
(2015) and includes the MIT licence.
[PCG64 source and licence](https://github.com/numpy/numpy/blob/v2.5.5/numpy/random/src/pcg64/pcg64.h)

```text
MIT License

PCG Random Number Generation for C.

Copyright 2014 Melissa O'Neill <oneill@pcg-random.org>

Permission is hereby granted, free of charge, to any person obtaining
a copy of this software and associated documentation files (the "Software"),
to deal in the Software without restriction, including without limitation
the rights to use, copy, modify, merge, publish, distribute, sublicense,
and/or sell copies of the Software, and to permit persons to whom the
Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS
FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER
IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN
CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```

## Teenage Engineering

EP-133 and K.O. II are trademarks of teenage engineering, which doesn't make or endorse
koii studio. The factory sound names in `koii_studio/device.py` were read off the device's
display so patterns can name pads; the on-screen device in the visualiser is drawn by
koii studio, in CSS, to match the hardware's layout.
