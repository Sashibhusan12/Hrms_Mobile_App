import React, { forwardRef, useImperativeHandle, useRef } from "react";
import { View } from "react-native";
import { WebView } from "react-native-webview";

/**
 * A hidden page, packed inside the app, that measures a face with the same library and models as the website.
 * measure(base64Jpeg) → { descriptor: number[128], photo: dataURL, metrics: { yaw, mouth, eyes, box } }
 * or throws with a message for the person.
 */
const FaceMeasurer = forwardRef(function FaceMeasurer({ onReady }, ref) {
  const web = useRef(null);
  const waiting = useRef(new Map());
  const seq = useRef(0);

  useImperativeHandle(ref, () => ({
    measure: (base64) => new Promise((resolve, reject) => {
      const id = ++seq.current;
      const timer = setTimeout(() => { waiting.current.delete(id); reject(new Error("The face check took too long. Please try again.")); }, 45000);
      waiting.current.set(id, { resolve, reject, timer });
      web.current?.injectJavaScript(`window.measureFace(${id}, ${JSON.stringify(base64)}); true;`);
    }),
  }));

  const onMessage = (e) => {
    let msg;
    try { msg = JSON.parse(e.nativeEvent.data); } catch { return; }
    if ("ready" in msg) { onReady?.(msg.ready, msg.error); return; }
    const w = waiting.current.get(msg.id);
    if (!w) return;
    clearTimeout(w.timer);
    waiting.current.delete(msg.id);
    if (msg.error) w.reject(new Error(msg.error));
    else w.resolve({ descriptor: msg.descriptor, photo: msg.photo, metrics: msg.metrics || null });
  };

  return (
    <View style={{ width: 1, height: 1, position: "absolute", opacity: 0 }} pointerEvents="none">
      <WebView
        ref={web}
        source={{ uri: "file:///android_asset/face/index.html" }}
        originWhitelist={["*"]}
        allowFileAccess
        allowFileAccessFromFileURLs
        javaScriptEnabled
        onMessage={onMessage}
        onError={() => onReady?.(false, "The face check page couldn't open.")}
      />
    </View>
  );
});

export default FaceMeasurer;
