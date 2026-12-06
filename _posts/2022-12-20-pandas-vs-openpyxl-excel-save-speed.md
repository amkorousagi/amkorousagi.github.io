---
layout: post
title: "pandas vs openpyxl 엑셀 저장 누가 더 빠를까?"
date: 2022-12-20 17:20:22 +0900
tags: ["이전 글", "Python", "pandas", "성능 비교"]
description: "5백만 개 정도의 행을 가진 데이터를 저장할 때 누가 더 빠른지 비교해보았습니다."
canonical_url: https://amkorousagi-money.tistory.com/entry/pandas-vs-openpyxl-%EC%97%91%EC%85%80-%EC%A0%80%EC%9E%A5-%EB%88%84%EA%B0%80-%EB%8D%94-%EB%B9%A0%EB%A5%BC%EA%B9%8C
---

> 티스토리에서 옮김 · [원문](https://amkorousagi-money.tistory.com/entry/pandas-vs-openpyxl-%EC%97%91%EC%85%80-%EC%A0%80%EC%9E%A5-%EB%88%84%EA%B0%80-%EB%8D%94-%EB%B9%A0%EB%A5%BC%EA%B9%8C)

## 설명

---

5백만 개 정도의 행을 가진 데이터를 저장할 때 누가 더 빠른지 비교해보았습니다.

## 비교 결과

---

![](/assets/img/tistory/pandas-vs-openpyxl-excel-save-speed/1.png)

pandas vs openpyxl

openpyxl: 7분

pandas : 14분

openpyxl이 2배 정도 더 빠릅니다.

pandas보다 openpyxl이 엑셀 활용에 더 특화된 라이브러리이기 때문에 더 간단하고 빠른 것으로 보입니다.

감사합니다.

관련 해외 레딧 :

[Pandas or openpyxl](https://www.reddit.com/r/learnpython/comments/r23xne/pandas_or_openpyxl/)
