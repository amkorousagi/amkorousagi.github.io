---
layout: post
title: "C/C++ 컴파일 및 실행 (여러 파일, 헤더파일 포함)"
date: 2023-02-17 13:44:47 +0900
tags: ["이전 글", "C++", "빌드"]
description: "C/C++에서 소스코드를 컴파일(compile)하고 실행(execute)하는 방법에 대하여 설명합니다."
canonical_url: https://amkorousagi-money.tistory.com/entry/CC-%EC%BB%B4%ED%8C%8C%EC%9D%BC-%EB%B0%8F-%EC%8B%A4%ED%96%89-%EC%97%AC%EB%9F%AC-%ED%8C%8C%EC%9D%BC-%ED%97%A4%EB%8D%94%ED%8C%8C%EC%9D%BC-%ED%8F%AC%ED%95%A8
---

> 티스토리에서 옮김 · [원문](https://amkorousagi-money.tistory.com/entry/CC-%EC%BB%B4%ED%8C%8C%EC%9D%BC-%EB%B0%8F-%EC%8B%A4%ED%96%89-%EC%97%AC%EB%9F%AC-%ED%8C%8C%EC%9D%BC-%ED%97%A4%EB%8D%94%ED%8C%8C%EC%9D%BC-%ED%8F%AC%ED%95%A8)

## 설명

---

C/C++에서 소스코드를 컴파일(compile)하고 실행(execute)하는 방법에 대하여 설명합니다.

특히 여러 파일과 헤더 파일이 있는 경우에 대하여 다룹니다.

## 방법

---

우선, 현재 디렉토리에 다음과 같은 파일들을 만듭니다,

main.c

```cpp
#include <stdio.h>
#include "foo.h"

int main(void){
    int y =  foo(100);
    printf("%d",y);
    return 0;
}
```

foo.c

```cpp
#include "foo.h"

int foo(int x){
    return x + 5;
}
```

foo.h

```cpp
int foo(int x);
```

그리고 컴파일 후 실행 합니다.

```cpp
gcc main.c foo.c -o testc
testc
```

.h로 끝나는 헤더파일의 경우 같은 디렉터리 내에 존재해야 합니다.

없다면

> main.c:1:10: fatal error: foo.h: No such file or directory 1 | #include "foo.h" | ^~~~~~~ compilation terminated. foo.c:1:10: fatal error: foo.h: No such file or directory 1 | #include "foo.h" | ^~~~~~~ compilation terminated.

과 같은 오류가 나옵니다.

또 #include "foo.h"를 모두 제거하거나 foo.h을 빈 파일로 만들면

> main.c: In function 'main': main.c:4:13: warning: implicit declaration of function 'foo' [-Wimplicit-function-declaration] 4 | int y = foo(100); |

과 같은 오류가 나옵니다.

C/C++의 경우 main 함수가 항상 entry point 이기 때문에 entry에 관련한 설정이 필요없습니다.

## 참조

---

[Creating your own header file in C](https://stackoverflow.com/questions/7109964/creating-your-own-header-file-in-c)
