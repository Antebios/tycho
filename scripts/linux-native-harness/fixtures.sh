#!/bin/bash
# Rebuilds the disposable fixture tree used by every native harness script.
F=/tmp/tycho-linux-regression/fixture
rm -rf $F; mkdir -p $F/work/project/src/nested $F/work/other $F/watch/child $F/many $F/images "$F/deep/a very long folder name for breadcrumb overflow/second long segment name here/third segment/fourth"
for n in a b c d; do printf "%s\n" $n > $F/work/project/$n.txt; done
printf 'x%.0s' {1..2048} > $F/work/project/b.txt
for i in $(seq -w 1 120); do echo $i > $F/many/file-$i.log; done
for i in 1 2 3 4 5 6; do magick -size 640x480 "plasma:" $F/images/photo-$i.png 2>/dev/null || magick -size 640x480 xc:"rgb($((i*40)),80,160)" $F/images/photo-$i.png; done
magick -size 800x600 gradient:blue-yellow $F/images/scene.jpg
echo notes > $F/images/notes.txt
echo seed > $F/watch/seed.txt
mkdir -p $F/images-many; magick -size 320x240 xc:teal /tmp/tycho-linux-regression/base.png
for i in $(seq -w 1 200); do cp /tmp/tycho-linux-regression/base.png $F/images-many/img-$i.png; done
mkdir -p "$F/cap dir ü" "/tmp/tycho-linux-regression/probe bin"
echo 1 > "$F/cap dir ü/one file.txt"; echo 2 > "$F/cap dir ü/zwei ü.txt"
cp /tmp/toolbar-process-probe "/tmp/tycho-linux-regression/probe bin/toolbar-process-probe"
echo ok
