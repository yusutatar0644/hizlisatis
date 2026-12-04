{
  "targets": [
    {
      "target_name": "winspool",
      "sources": ["electron/ana/winspool/winspool.cc"],
      "conditions": [
        ["OS=='win'", { "libraries": ["winspool.lib"] }]
      ]
    }
  ]
}
