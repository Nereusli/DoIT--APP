package com.mytasks.app;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
  @Override
  public void onCreate(Bundle savedInstanceState) {
    // 必须在 super.onCreate 之前注册！
    // super.onCreate 末尾会调用 load() 创建 Bridge 并实例化插件，
    // 之后再 registerPlugin 只是往已消费的 builder 里追加，永远不生效
    // （v2.1~v2.3 报 "DoitBridge plugin not implemented" 的根因）
    registerPlugin(DoitBridge.class);
    super.onCreate(savedInstanceState);
  }
}
