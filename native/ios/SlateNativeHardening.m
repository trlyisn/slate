#import <Foundation/Foundation.h>
#import <UIKit/UIKit.h>
#import <WebKit/WebKit.h>
#import <objc/runtime.h>

static NSString *const kSlateRuleListIdentifier = @"com.personal.slate.adblock.v1";
static NSString *const kSlatePrivacyShieldDefaultsKey = @"slate_privacy_shield_enabled";
static NSString *const kSlateContentBlockerDefaultsKey = @"slate_content_blocker_enabled";
static const NSInteger kSlateShieldViewTag = 987654;
static const NSInteger kSlateShieldFadingTag = 987655;

static WKContentRuleList *sCompiledRuleList = nil;
static NSHashTable<WKWebView *> *sPendingWebViews = nil;
static BOOL sCompilationStarted = NO;

static BOOL SlateDefaultsBool(NSString *key, BOOL fallback) {
  id value = [[NSUserDefaults standardUserDefaults] objectForKey:key];
  if (value == nil) {
    return fallback;
  }
  return [value boolValue];
}

static void SlateCompileContentRulesIfNeeded(void) {
  if (!SlateDefaultsBool(kSlateContentBlockerDefaultsKey, YES)) {
    return;
  }
  if (sCompilationStarted || sCompiledRuleList != nil) {
    return;
  }
  sCompilationStarted = YES;

  NSURL *rulesURL = [[NSBundle mainBundle] URLForResource:@"slate-content-rules"
                                            withExtension:@"json"];
  if (!rulesURL) {
    NSLog(@"[Slate] slate-content-rules.json not found in main bundle.");
    return;
  }

  NSError *readError = nil;
  NSString *rulesJSON = [NSString stringWithContentsOfURL:rulesURL
                                                 encoding:NSUTF8StringEncoding
                                                    error:&readError];
  if (!rulesJSON || readError) {
    NSLog(@"[Slate] Failed reading slate-content-rules.json: %@", readError);
    return;
  }

  [[WKContentRuleListStore defaultStore]
      compileContentRuleListForIdentifier:kSlateRuleListIdentifier
                   encodedContentRuleList:rulesJSON
                        completionHandler:^(WKContentRuleList *ruleList, NSError *error) {
                          if (error || !ruleList) {
                            NSLog(@"[Slate] WKContentRuleList compile error: %@", error);
                            return;
                          }
                          dispatch_async(dispatch_get_main_queue(), ^{
                            sCompiledRuleList = ruleList;
                            if (!SlateDefaultsBool(kSlateContentBlockerDefaultsKey, YES)) {
                              [sPendingWebViews removeAllObjects];
                              return;
                            }
                            for (WKWebView *wv in [sPendingWebViews allObjects]) {
                              [wv.configuration.userContentController addContentRuleList:ruleList];
                            }
                            [sPendingWebViews removeAllObjects];
                          });
                        }];
}

static UIView *SlateCreatePrivacyShieldView(CGRect frame) {
  UIView *container = [[UIView alloc] initWithFrame:frame];
  container.tag = kSlateShieldViewTag;
  container.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
  container.backgroundColor = [UIColor colorWithRed:0.0 green:0.0 blue:0.0 alpha:0.96];
  container.userInteractionEnabled = YES;

  UIBlurEffect *blur = [UIBlurEffect effectWithStyle:UIBlurEffectStyleSystemUltraThinMaterialDark];
  UIVisualEffectView *blurView = [[UIVisualEffectView alloc] initWithEffect:blur];
  blurView.frame = container.bounds;
  blurView.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
  [container addSubview:blurView];

  UIImageSymbolConfiguration *symbolConfig =
      [UIImageSymbolConfiguration configurationWithPointSize:42.0 weight:UIImageSymbolWeightMedium];
  UIImage *shieldImage = [UIImage systemImageNamed:@"lock.shield.fill"
                                 withConfiguration:symbolConfig];
  if (shieldImage) {
    UIImageView *iconView = [[UIImageView alloc] initWithImage:shieldImage];
    iconView.tintColor = [UIColor colorWithRed:0.557 green:0.557 blue:0.576 alpha:1.0];
    iconView.translatesAutoresizingMaskIntoConstraints = NO;
    [container addSubview:iconView];

    [NSLayoutConstraint activateConstraints:@[
      [iconView.centerXAnchor constraintEqualToAnchor:container.centerXAnchor],
      [iconView.centerYAnchor constraintEqualToAnchor:container.centerYAnchor],
    ]];
  }

  return container;
}

static NSArray<UIWindow *> *SlateAllWindows(BOOL includeHidden) {
  NSMutableArray<UIWindow *> *windows = [NSMutableArray array];
  UIApplication *app = [UIApplication sharedApplication];
  for (UIScene *scene in app.connectedScenes) {
    if ([scene isKindOfClass:[UIWindowScene class]]) {
      UIWindowScene *windowScene = (UIWindowScene *)scene;
      for (UIWindow *window in windowScene.windows) {
        if (includeHidden || (!window.hidden && window.alpha > 0.0)) {
          [windows addObject:window];
        }
      }
    }
  }
  return windows;
}

static void SlateShowPrivacyShield(void) {
  if (!SlateDefaultsBool(kSlatePrivacyShieldDefaultsKey, YES)) {
    return;
  }
  void (^applyBlock)(void) = ^{
    for (UIWindow *window in SlateAllWindows(NO)) {
      for (UIView *subview in [window.subviews copy]) {
        if (subview.tag == kSlateShieldFadingTag) {
          [subview.layer removeAllAnimations];
          [subview removeFromSuperview];
        }
      }
      UIView *existing = [window viewWithTag:kSlateShieldViewTag];
      if (existing) {
        existing.frame = window.bounds;
        existing.alpha = 1.0;
        existing.userInteractionEnabled = YES;
        [window bringSubviewToFront:existing];
        continue;
      }
      UIView *shield = SlateCreatePrivacyShieldView(window.bounds);
      [window addSubview:shield];
      [window bringSubviewToFront:shield];
    }
  };

  if ([NSThread isMainThread]) {
    applyBlock();
  } else {
    dispatch_async(dispatch_get_main_queue(), applyBlock);
  }
}

static void SlateHidePrivacyShield(void) {
  dispatch_async(dispatch_get_main_queue(), ^{
    for (UIWindow *window in SlateAllWindows(YES)) {
      for (UIView *subview in [window.subviews copy]) {
        if (subview.tag == kSlateShieldViewTag || subview.tag == kSlateShieldFadingTag) {
          subview.tag = kSlateShieldFadingTag;
          subview.userInteractionEnabled = NO;
          [UIView animateWithDuration:0.18
                           animations:^{
                             subview.alpha = 0.0;
                           }
                           completion:^(__unused BOOL finished) {
                             [subview removeFromSuperview];
                           }];
        }
      }
    }
  });
}

@interface WKWebView (SlateHardening)
@end

@implementation WKWebView (SlateHardening)

- (instancetype)initWithSlateFrame:(CGRect)frame
                     configuration:(WKWebViewConfiguration *)configuration {
  BOOL blockerEnabled = SlateDefaultsBool(kSlateContentBlockerDefaultsKey, YES);
  if (blockerEnabled && configuration && sCompiledRuleList != nil) {
    [configuration.userContentController addContentRuleList:sCompiledRuleList];
  }

  // Calls the original -[WKWebView initWithFrame:configuration:]
  // Method name MUST start with "init" to preserve ARC init-family retain semantics.
  WKWebView *instance = [self initWithSlateFrame:frame configuration:configuration];

  if (blockerEnabled && instance && sCompiledRuleList == nil) {
    if (!sPendingWebViews) {
      sPendingWebViews = [NSHashTable weakObjectsHashTable];
    }
    [sPendingWebViews addObject:instance];
    SlateCompileContentRulesIfNeeded();
  }

  return instance;
}

@end

@interface SlateNativeHardeningBootstrap : NSObject
@end

@implementation SlateNativeHardeningBootstrap

+ (void)load {
  static dispatch_once_t onceToken;
  dispatch_once(&onceToken, ^{
    // Swizzle -[WKWebView initWithFrame:configuration:]
    SEL originalSelector = @selector(initWithFrame:configuration:);
    SEL swizzledSelector = @selector(initWithSlateFrame:configuration:);
    Method originalMethod = class_getInstanceMethod([WKWebView class], originalSelector);
    Method swizzledMethod = class_getInstanceMethod([WKWebView class], swizzledSelector);
    if (originalMethod && swizzledMethod) {
      method_exchangeImplementations(originalMethod, swizzledMethod);
    }

    NSNotificationCenter *nc = [NSNotificationCenter defaultCenter];
    [nc addObserverForName:UIApplicationDidFinishLaunchingNotification
                    object:nil
                     queue:[NSOperationQueue mainQueue]
                usingBlock:^(__unused NSNotification *note) {
                  SlateCompileContentRulesIfNeeded();
                }];

    [nc addObserverForName:UIApplicationWillResignActiveNotification
                    object:nil
                     queue:nil
                usingBlock:^(__unused NSNotification *note) {
                  SlateShowPrivacyShield();
                }];

    [nc addObserverForName:UIApplicationDidEnterBackgroundNotification
                    object:nil
                     queue:nil
                usingBlock:^(__unused NSNotification *note) {
                  SlateShowPrivacyShield();
                }];

    [nc addObserverForName:UIApplicationDidBecomeActiveNotification
                    object:nil
                     queue:[NSOperationQueue mainQueue]
                usingBlock:^(__unused NSNotification *note) {
                  SlateHidePrivacyShield();
                }];
  });
}

@end
