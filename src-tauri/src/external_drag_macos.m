#import <AppKit/AppKit.h>
#import <Foundation/Foundation.h>
#import <dispatch/dispatch.h>

#include <stdbool.h>
#include <stddef.h>
#include <stdlib.h>
#include <string.h>

/// AppKit requires every dragging session to have a source. This singleton
/// advertises a copy-only operation and intentionally has no application state;
/// Tycho owns selection and file validation before reaching this bridge.
@interface TYFileDragSource : NSObject <NSDraggingSource>
@end

@implementation TYFileDragSource

- (NSDragOperation)draggingSession:(NSDraggingSession *)session
    sourceOperationMaskForDraggingContext:(NSDraggingContext)context {
  return NSDragOperationCopy;
}

- (BOOL)ignoreModifierKeysForDraggingSession:(NSDraggingSession *)session {
  return YES;
}

@end

static TYFileDragSource *tycho_drag_source(void) {
  static TYFileDragSource *source;
  static dispatch_once_t once_token;
  dispatch_once(&once_token, ^{
    source = [TYFileDragSource new];
  });
  return source;
}

static char *tycho_drag_error(NSString *message) {
  return strdup(message.UTF8String ?: "Unknown macOS drag error.");
}

void tycho_free_external_file_drag_error(char *error) {
  free(error);
}

/// Starts a native AppKit drag from Tauri's content NSView.
///
/// The caller must invoke this on AppKit's main thread while the originating
/// left-button event is still current. AppKit owns the resulting drag session;
/// returning NULL means that the session started, not that its target accepted
/// the eventual drop.
char *tycho_start_external_file_drag_macos(
    void *raw_view,
    const char *const *path_bytes,
    size_t path_count) {
  @autoreleasepool {
    if (raw_view == NULL || path_bytes == NULL || path_count == 0) {
      return tycho_drag_error(@"No files or native view were available for the macOS drag.");
    }

    NSEvent *event = NSApp.currentEvent;
    if (event == nil ||
        (event.type != NSEventTypeLeftMouseDown &&
         event.type != NSEventTypeLeftMouseDragged)) {
      return tycho_drag_error(
          @"macOS requires the file drag to start while the left mouse button is held.");
    }

    NSView *view = (__bridge NSView *)raw_view;
    NSMutableArray<NSDraggingItem *> *items =
        [NSMutableArray arrayWithCapacity:path_count];

    for (size_t index = 0; index < path_count; index++) {
      NSString *path = [NSString stringWithUTF8String:path_bytes[index]];
      if (path == nil) {
        return tycho_drag_error(@"A selected path is not valid UTF-8 for macOS.");
      }

      NSURL *url = [NSURL fileURLWithPath:path];
      NSDraggingItem *item =
          [[NSDraggingItem alloc] initWithPasteboardWriter:url];
      [items addObject:item];
    }

    NSPoint location = [view convertPoint:event.locationInWindow fromView:nil];
    for (NSDraggingItem *item in items) {
      [item setDraggingFrame:NSMakeRect(location.x, location.y, 1, 1)
                    contents:nil];
    }

    [view beginDraggingSessionWithItems:items
                                  event:event
                                 source:tycho_drag_source()];
    return NULL;
  }
}
