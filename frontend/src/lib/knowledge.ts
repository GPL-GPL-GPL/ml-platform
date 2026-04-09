/**
 * ML knowledge base used across the entire platform.
 *
 * - `concepts`: long-form explanations rendered in expandable cards.
 * - `glossary`: short tooltip definitions for in-line jargon.
 * - `taskTypeInfo`: descriptions of classification / regression / clustering.
 * - `metricInfo`: per-metric explanations with quality guidance.
 * - `analogies`: everyday analogies for abstract ML concepts.
 * - `commonMistakes`: pitfalls beginners hit, shown contextually.
 *
 * Keep entries plain-language. The audience is someone who has used
 * spreadsheets but never trained a model before.
 */

export interface Concept {
  id: string;
  title: string;
  short: string;
  long: string;
  analogy?: string;
  example?: string;
  whenItMatters?: string;
  commonMistake?: string;
}

export const concepts: Record<string, Concept> = {
  dataset_quality: {
    id: "dataset_quality",
    title: "Why dataset quality matters",
    short: "Models are only as good as the data they learn from.",
    long: "Machine-learning models look for patterns in your data. If columns are full of missing values, if every row has a unique ID-like value, or if a column never changes, the model can't learn anything useful from it. Cleaning these issues up before training will almost always improve your results.",
    analogy: "Think of it like cooking: even the best chef can't make a great meal from spoiled ingredients. Your data is the ingredient list.",
    example: "If you train a churn model on a dataset where 60% of the 'last_login' column is empty, the model will mostly learn to ignore that column -- even if it's actually the most predictive signal.",
    whenItMatters: "Always check the dataset quality score before kicking off training. A grade of C or worse means you should investigate the highlighted columns first.",
    commonMistake: "Training on raw data without checking quality first. A 10-minute data cleanup can improve accuracy more than hours of hyperparameter tuning.",
  },

  task_type: {
    id: "task_type",
    title: "What is a task type?",
    short: "Choosing whether you're predicting a category, a number, or finding groups.",
    long: "ML tasks fall into a few buckets. Classification predicts which group a row belongs to (spam or not spam). Regression predicts a number on a continuous scale (house price). Clustering finds natural groupings without being told what they are. The task type determines which models, metrics and validation techniques apply.",
    analogy: "Classification is like sorting mail into bins (spam / not spam). Regression is like estimating how long your commute will take (a number). Clustering is like sorting a bag of mixed candy by type without knowing the names -- you group similar ones together.",
    example: "If your target column is 'churned' (true / false), that's binary classification. If it's 'lifetime_value' in dollars, that's regression. If you don't have a target column at all and just want to segment customers, that's clustering.",
    whenItMatters: "The wizard tries to detect this automatically from your target column, but it's worth confirming the recommendation before moving on.",
  },

  target_column: {
    id: "target_column",
    title: "What is a target column?",
    short: "The column the model is trying to predict.",
    long: "Your target column is the answer key. During training, the model sees the features and learns to map them to the target. When you later use the model, you'll feed in the features and the model will predict what the target should be. The target needs to actually exist in your historical data for supervised learning to work.",
    analogy: "It's the answer sheet for a test. The model studies the questions (features) alongside the answers (target) so it can answer new questions on its own later.",
    example: "If you're building a model to predict which customers will churn, your target column might be 'churned_within_30_days' with values true or false.",
    whenItMatters: "Pick the column you're actually trying to predict in production -- not just one that's interesting. If you can't get this column at prediction time, the model is useless.",
    commonMistake: "Picking a column that's a consequence of the thing you're trying to predict (e.g., using 'cancellation_date' to predict churn). That's called data leakage.",
  },

  feature_columns: {
    id: "feature_columns",
    title: "What are features?",
    short: "The input columns the model gets to look at.",
    long: "Features are the signals the model uses to predict the target. More features aren't always better -- irrelevant or duplicate columns add noise and can slow training. The wizard recommends features that are statistically related to your target, but you may know domain reasons to include or exclude others.",
    analogy: "If predicting the target is like solving a mystery, features are the clues. Too many irrelevant clues make the detective slower and more confused, not better.",
    example: "For a churn model, 'days_since_last_login' and 'support_tickets_last_30d' are good features. 'customer_id' is a bad feature because it's unique per row and tells the model nothing.",
    whenItMatters: "Be especially careful not to include features that 'leak' the answer. For example, including 'cancellation_date' when predicting churn is cheating -- the model would only work after the customer has already churned.",
    commonMistake: "Including every column without thinking. ID columns, timestamps, and columns that directly encode the target will mislead the model.",
  },

  train_val_test: {
    id: "train_val_test",
    title: "Why split data into train, validation, and test?",
    short: "To honestly measure how well the model generalizes to new data.",
    long: "If you train and evaluate on the same rows, the model can simply memorize them and look perfect -- but it will fail on real-world data. Instead, we hold out some rows the model never sees during training (the test set) and use those to measure real performance. The validation set is used to tune the model without contaminating the test set.",
    analogy: "Training data = textbook problems you study from. Validation data = pop quizzes during the semester (you see your score and adjust). Test data = the final exam locked in a vault (opened only once, after all studying is done).",
    example: "A common split is 70% training / 15% validation / 15% test. With 10,000 rows, that's 7,000 rows the model learns from, 1,500 rows used to compare model variants, and 1,500 final rows you only check at the very end.",
    whenItMatters: "If your test accuracy is much lower than your training accuracy, the model is overfitting -- it memorized the training rows instead of learning general patterns.",
    commonMistake: "Making the test set too small. With only 50 test rows, your metric could swing wildly just from random chance.",
  },

  overfitting: {
    id: "overfitting",
    title: "Overfitting",
    short: "When a model memorizes training data instead of learning patterns.",
    long: "An overfitted model gets near-perfect scores during training but performs badly on new data. It's like a student who memorizes practice questions verbatim instead of understanding the material -- they ace the practice test but fail the real one. Overfitting happens when models are too complex for the amount of data, or when training runs too long.",
    analogy: "Imagine memorizing every question and answer from last year's exam. You'd score 100% on that exact test, but 40% on this year's different questions. That's overfitting.",
    whenItMatters: "Watch for a big gap between training and validation accuracy. The bigger the gap, the more overfitted the model.",
    commonMistake: "Celebrating high training accuracy without checking validation. A model with 99% training accuracy and 60% validation accuracy is badly overfitted.",
  },

  underfitting: {
    id: "underfitting",
    title: "Underfitting",
    short: "When a model is too simple to capture the patterns in your data.",
    long: "An underfitted model performs poorly on both training and test data. It hasn't learned enough from the data to make useful predictions. This usually means the model is too simple for the complexity of the problem, there aren't enough features, or the data is too noisy.",
    analogy: "Like trying to describe the shape of a coastline using only a ruler -- the tool is too simple for the job. You need more flexibility.",
    whenItMatters: "If both training and test metrics are poor, the model is likely underfitting. Try a more complex model, add more features, or engineer better features.",
    commonMistake: "Assuming more data always helps. If the model is too simple, more data won't fix it -- you need a more capable model.",
  },

  hyperparameters: {
    id: "hyperparameters",
    title: "Hyperparameters",
    short: "Settings that control how the model learns -- not learned from the data.",
    long: "Unlike model weights (which are learned during training), hyperparameters are knobs you set before training starts. Examples include the number of trees in a random forest, the learning rate of gradient boosting, or how deep a tree can grow. Different hyperparameter values can produce very different models.",
    analogy: "If the model is a student, hyperparameters are the study habits -- how many hours to study (n_estimators), how deeply to read each chapter (max_depth), and how much to adjust after each practice test (learning_rate).",
    example: "A Random Forest with 10 trees trains in seconds but is less accurate. With 500 trees, it's slower but usually more accurate -- up to a point.",
    whenItMatters: "Start with the 'balanced' preset. Only tune hyperparameters once you have a baseline you understand.",
    commonMistake: "Spending hours tweaking hyperparameters before checking data quality. Better data almost always beats better tuning.",
  },

  feature_importance: {
    id: "feature_importance",
    title: "Feature importance",
    short: "Which inputs the model relied on most.",
    long: "After training, we can ask the model which features it found most useful. This is one of the best ways to sanity-check a model and explain its predictions to stakeholders. If the most important feature is something nonsensical, you probably have a data leakage bug.",
    analogy: "Like asking a detective which clue cracked the case. If they say 'the victim's phone number,' something is wrong. If they say 'the fingerprint at the scene,' that makes sense.",
    whenItMatters: "Always look at feature importance after training. It's the easiest way to catch leakage and to build trust with non-technical reviewers.",
    commonMistake: "Ignoring feature importance. A model might be 'accurate' for the wrong reasons -- like using a column that won't be available in production.",
  },

  confusion_matrix: {
    id: "confusion_matrix",
    title: "Confusion matrix",
    short: "A grid showing where the model got predictions right and wrong.",
    long: "For classification problems, the confusion matrix counts how many predictions of each class were correct or wrong. Rows are the true labels, columns are the predicted labels. A model that's perfect at predicting two classes will have all of its predictions on the diagonal.",
    analogy: "Like a teacher's grading sheet: for each student answer, it shows what the right answer was vs. what the student wrote. The diagonal cells are correct answers; everything off-diagonal is a specific type of mistake.",
    example: "If you're predicting 'churn' vs 'not churn' and your matrix shows you correctly caught 80 out of 100 churners but also wrongly flagged 30 non-churners as churners, that's a useful tradeoff to discuss with the business.",
    whenItMatters: "Single-number metrics like accuracy can hide very lopsided errors. Always look at the matrix.",
    commonMistake: "Only looking at overall accuracy. A model might have 95% accuracy by always predicting the majority class, while completely failing to identify the minority class you care about.",
  },

  data_leakage: {
    id: "data_leakage",
    title: "Data leakage",
    short: "When training data accidentally contains information from the future.",
    long: "Data leakage means your model has access to information during training that it wouldn't have at prediction time. This makes the model look great in testing but fail in production. Common sources: including the target column as a feature, using post-event data to predict the event, or not splitting data before preprocessing.",
    analogy: "Like taking a test where someone accidentally left the answer key face-up on the desk. You'd score perfectly, but you didn't actually learn the material.",
    example: "Using 'cancellation_date' to predict 'will_churn' -- the cancellation date only exists after someone has already churned. The model learns to check if cancellation_date is filled in, which is useless for predicting future churn.",
    whenItMatters: "If your test metrics seem too good to be true (99%+ accuracy on a hard problem), suspect leakage. Check feature importance -- leaked features typically dominate.",
    commonMistake: "Normalizing or imputing data before splitting. If you compute the mean on all data including the test set, the test set has 'leaked' its distribution into training.",
  },

  model_selection: {
    id: "model_selection",
    title: "How to choose a model",
    short: "Different algorithms have different strengths. Start simple.",
    long: "There's no single 'best' model -- it depends on your data size, number of features, whether you need interpretability, and how much time you have. Tree-based models (Random Forest, Gradient Boosting) work well on tabular data with minimal tuning. Logistic Regression is fast and interpretable but less powerful on complex patterns. Start with the recommended model and only switch if results are poor.",
    analogy: "Choosing a model is like choosing a vehicle. A bicycle (Logistic Regression) is simple, efficient, and easy to understand. An SUV (Random Forest) handles most terrain. A race car (Gradient Boosting) is fastest but needs more tuning.",
    whenItMatters: "For most tabular datasets, the model choice matters less than data quality and feature selection. Don't agonize over it -- the platform recommends one based on your data.",
    commonMistake: "Jumping straight to the most complex model. A simpler model you understand is worth more than a complex one you can't explain.",
  },

  preprocessing: {
    id: "preprocessing",
    title: "Data preprocessing",
    short: "Cleaning and transforming your data before the model sees it.",
    long: "Most models can't handle raw data directly. Preprocessing includes: filling in missing values (imputation), converting text categories to numbers (encoding), and putting numeric columns on similar scales (scaling). The platform handles this automatically, but understanding what's happening helps you make better choices.",
    analogy: "Like prepping ingredients before cooking. You wash, peel, and chop vegetables before they go in the pan. Raw, unprepped data is like throwing a whole potato into the oven -- technically possible, but the result won't be great.",
    whenItMatters: "The imputation strategy you choose in Step 4 matters most when you have many missing values. Mean works for normally distributed data; median is better when outliers are present.",
    commonMistake: "Forgetting that encoding creates many new columns from one categorical column. A column with 1000 unique categories becomes 1000 binary columns -- this can slow training dramatically.",
  },

  cross_validation: {
    id: "cross_validation",
    title: "Cross-validation",
    short: "Testing a model multiple times on different data splits for more reliable scores.",
    long: "Instead of a single train/test split, cross-validation divides data into K folds and trains K separate models -- each time using a different fold as the test set. The final score is the average across all folds. This gives a more stable estimate of performance, especially with small datasets.",
    analogy: "Like taking the same exam 5 different times with different questions each time. Your average score across all 5 attempts is a much better measure of your knowledge than any single attempt.",
    whenItMatters: "Cross-validation is most valuable with small datasets (<1000 rows) where a single random split could be misleading.",
  },

  regularization: {
    id: "regularization",
    title: "Regularization",
    short: "Deliberately limiting model complexity to prevent overfitting.",
    long: "Regularization techniques penalize models for being too complex. In tree models, this means limiting tree depth or requiring a minimum number of samples per leaf. In linear models, it means penalizing large coefficients. The goal is to find the sweet spot between underfitting (too simple) and overfitting (too complex).",
    analogy: "Like a word limit on an essay. Without a limit, you might ramble and include irrelevant details. With a limit, you're forced to focus on what matters most.",
    whenItMatters: "If you see a large gap between training and validation performance, try increasing regularization (lower max_depth, higher min_samples_leaf).",
  },

  class_imbalance: {
    id: "class_imbalance",
    title: "Class imbalance",
    short: "When one class vastly outnumbers another in your training data.",
    long: "If 95% of your data is 'not fraud' and only 5% is 'fraud', the model can achieve 95% accuracy by always predicting 'not fraud' -- while catching zero actual fraud cases. This is class imbalance. Special metrics (F1, ROC-AUC) and techniques (resampling, class weights) help deal with it.",
    analogy: "Imagine a security guard who says 'nobody is suspicious' to everyone. They'd be 'right' 99% of the time in a safe neighborhood, but they're not actually doing their job.",
    example: "In a fraud detection dataset with 10,000 transactions where only 50 are fraudulent, accuracy is meaningless. Use precision, recall, and F1 instead.",
    whenItMatters: "Whenever the class you care about (fraud, churn, disease) is the minority. Always check the confusion matrix to see if the model is just predicting the majority class.",
    commonMistake: "Using accuracy as your primary metric on imbalanced data. It can hide the fact that the model ignores the minority class entirely.",
  },

  ensemble_methods: {
    id: "ensemble_methods",
    title: "Ensemble methods",
    short: "Combining multiple models for better predictions.",
    long: "Random Forests and Gradient Boosting are ensemble methods -- they train many small models (usually decision trees) and combine their predictions. Random Forests train trees independently and average them (bagging). Gradient Boosting trains trees sequentially, with each new tree correcting the mistakes of the previous ones (boosting).",
    analogy: "Random Forest = asking 100 people to independently estimate the number of jelly beans in a jar. The average of their guesses is usually better than any individual guess. Gradient Boosting = each person sees the previous person's mistake and tries to correct it, getting progressively closer.",
    whenItMatters: "Ensemble methods almost always outperform single models on tabular data. The platform defaults to them for good reason.",
  },
};

// --- Glossary (one-liners shown in tooltips via GlossaryTerm component) ---

export const glossary: Record<string, string> = {
  // Metrics
  accuracy: "Percentage of predictions that were correct. Misleading when classes are imbalanced.",
  precision: "Of the rows the model flagged as positive, what percent really were. High precision = few false alarms.",
  recall: "Of the rows that really were positive, what percent the model caught. High recall = few missed cases.",
  f1: "Single-number balance between precision and recall (harmonic mean). Use when both false positives and false negatives matter.",
  roc_auc: "Area under the ROC curve. 1.0 is perfect, 0.5 is random guessing. Useful for ranking models on imbalanced data.",
  mae: "Mean Absolute Error -- average size of the prediction mistake, in the same units as the target.",
  rmse: "Root Mean Squared Error -- like MAE but penalizes big mistakes more. Same units as the target.",
  r2: "R-squared -- fraction of the target's variance explained by the model. 1.0 is perfect, 0 means the model is no better than guessing the mean.",
  silhouette_score: "Measures how well clusters are separated. Ranges from -1 to 1. Higher is better; above 0.5 suggests meaningful clusters.",

  // Preprocessing
  imputation: "Filling in missing values so the model can use the row. Mean / median / zero are common strategies.",
  scaling: "Putting numeric features on a similar scale so models like logistic regression don't get dominated by big-magnitude columns.",
  encoding: "Turning categorical text values into numbers the model can use (one-hot encoding is the most common).",
  normalization: "Rescaling features to a 0-1 range. Important for distance-based models, less critical for tree-based ones.",
  one_hot_encoding: "Converts a category column into multiple binary columns -- one per unique value. 'Color: red/blue/green' becomes three columns.",

  // Hyperparameters
  random_state: "A seed that makes random parts of training reproducible. Set it to any number; the value itself doesn't matter.",
  n_estimators: "How many trees to train in the ensemble. More trees = slower but usually more accurate, up to a point.",
  max_depth: "Maximum depth of each decision tree. Smaller = simpler = less overfitting. null means unlimited.",
  learning_rate: "How much each new tree adjusts the prediction. Smaller values train more carefully (often paired with more trees).",
  min_samples_split: "Minimum rows required to split a tree node. Higher values prevent the model from learning noise in small groups.",
  min_samples_leaf: "Minimum rows in a leaf node. Prevents the model from creating rules that apply to only a few examples.",
  max_features: "How many features each tree considers at each split. Lower values increase diversity between trees.",
  subsample: "Fraction of rows used per tree. Lower values add randomness, reducing overfitting at the cost of bias.",
  n_clusters: "Number of groups to find in clustering. There's no perfect answer -- try several and compare silhouette scores.",
  C: "Regularization strength for logistic regression. Smaller C = more regularization = simpler model.",
  penalty: "Type of regularization for linear models. L1 can zero out unimportant features; L2 shrinks all coefficients evenly.",

  // Model types
  logistic_regression: "A fast, interpretable model for classification. Draws a straight line (or hyperplane) to separate classes. Works best when the relationship between features and target is roughly linear.",
  random_forest: "An ensemble of decision trees that each see a random subset of features. Robust, rarely overfits badly, good default choice for tabular data.",
  gradient_boosting: "Builds trees sequentially, each correcting the previous one's errors. Often the most accurate on tabular data, but needs more tuning.",
  decision_tree: "A single tree of if/then rules. Highly interpretable but prone to overfitting. Ensembles of trees (Random Forest, Gradient Boosting) are almost always better.",
  kmeans: "Groups data into K clusters by minimizing distance to cluster centers. Fast but assumes roughly spherical clusters of similar size.",

  // Concepts
  train_set: "The rows the model learns from. Typically 60-80% of the dataset.",
  validation_set: "Rows used during training to tune the model and catch overfitting. The model never trains on these, but we use the scores to pick the best configuration.",
  test_set: "Rows held back until training is completely finished. The honest report card on real-world performance.",
  overfitting: "When a model memorizes training data instead of learning general patterns. Shows as a big gap between training and test performance.",
  underfitting: "When a model is too simple to capture patterns. Shows as poor performance on both training and test data.",
  data_leakage: "When the model accidentally has access to information it wouldn't have in production. Makes results look unrealistically good.",
  feature_importance: "A score showing how much each input feature contributed to the model's decisions.",
  confusion_matrix: "A grid showing correct and incorrect predictions for each class. Rows = true labels, columns = predicted labels.",
  cross_validation: "Testing a model on multiple different train/test splits for a more reliable performance estimate.",
  regularization: "Techniques that limit model complexity to prevent overfitting.",
  class_imbalance: "When one class is much more common than another, making accuracy misleading.",
  baseline: "The simplest possible prediction (e.g., always guessing the most common class). Your model should beat this.",
  epoch: "One complete pass through the training data. Some models train for multiple epochs.",
  convergence: "When additional training stops improving the model. The model has learned what it can from the data.",
  bias: "Systematic errors in predictions. High bias means the model consistently misses in the same direction.",
  variance: "How much predictions change with different training data. High variance means the model is unstable.",
};

// --- Task type metadata ---

export const taskTypeInfo: Record<
  string,
  {
    label: string;
    tagline: string;
    description: string;
    examples: string[];
    metric: string;
    bestMetric: string;
    whatToWatch: string;
  }
> = {
  classification: {
    label: "Classification",
    tagline: "Predict which group a row belongs to",
    description:
      "Use classification when your target is a category -- yes/no, fraud/legit, A/B/C. The model outputs the most likely class and (optionally) a confidence score.",
    examples: [
      "Will this customer churn next month?",
      "Is this transaction fraudulent?",
      "Which product category does this listing belong to?",
    ],
    metric: "Accuracy, precision, recall, F1, ROC-AUC",
    bestMetric: "F1 or ROC-AUC (especially with imbalanced classes)",
    whatToWatch: "Check the confusion matrix -- high overall accuracy can mask poor performance on the class you actually care about.",
  },
  regression: {
    label: "Regression",
    tagline: "Predict a number on a continuous scale",
    description:
      "Use regression when your target is a number that could take any value within a range -- dollar amounts, weights, durations. The model outputs the predicted number directly.",
    examples: [
      "How much will this house sell for?",
      "How many units of this SKU will we ship next week?",
      "How long until this machine needs maintenance?",
    ],
    metric: "MAE, RMSE, R-squared",
    bestMetric: "R-squared for overall fit; MAE for intuitive error size",
    whatToWatch: "Check the predicted vs actual scatter plot. Points far from the diagonal are large errors -- investigate those cases.",
  },
  clustering: {
    label: "Clustering",
    tagline: "Find natural groups without labels",
    description:
      "Use clustering when you don't have a target column but want to segment your rows into groups based on similarity. There's no right answer -- the model finds whatever structure is in the data.",
    examples: [
      "Segment customers into personas for marketing",
      "Group product reviews by theme",
      "Detect outlier transactions without labelled fraud examples",
    ],
    metric: "Silhouette score, inertia",
    bestMetric: "Silhouette score (higher = better-separated clusters)",
    whatToWatch: "Try different numbers of clusters. If silhouette score doesn't change much, the data may not have clear group structure.",
  },
};

// --- Metric explanations with quality guidance ---

export interface MetricGuide {
  label: string;
  explanation: string;
  goodWhen: string;
  /** [poor threshold, warn threshold] -- above warn = good. For lower-is-better metrics, reversed. */
  thresholds: [number, number];
  higherIsBetter: boolean;
  interpret: (value: number) => string;
}

export const metricInfo: Record<string, MetricGuide> = {
  accuracy: {
    label: "Accuracy",
    explanation: "The fraction of predictions that exactly matched the true label.",
    goodWhen: "Classes are roughly balanced and all errors cost about the same.",
    thresholds: [0.6, 0.8],
    higherIsBetter: true,
    interpret: (v) =>
      v >= 0.9
        ? "Excellent. The model gets the vast majority right."
        : v >= 0.8
        ? "Good. Solid performance, but check if it's masking class-specific weakness."
        : v >= 0.6
        ? "Fair. There's room for improvement -- check feature importance and the confusion matrix."
        : "Poor. The model may be guessing. Check for data issues or try a different approach.",
  },
  precision: {
    label: "Precision",
    explanation: "Of all rows the model predicted as positive, the fraction that really were.",
    goodWhen: "False positives are costly (e.g., incorrectly flagging a legit transaction as fraud).",
    thresholds: [0.5, 0.75],
    higherIsBetter: true,
    interpret: (v) =>
      v >= 0.85
        ? "High. When the model says positive, it's very likely correct."
        : v >= 0.7
        ? "Moderate. Some false positives, but generally reliable."
        : "Low. Many false alarms -- the model is too trigger-happy.",
  },
  recall: {
    label: "Recall",
    explanation: "Of all rows that really are positive, the fraction the model caught.",
    goodWhen: "False negatives are costly (e.g., missing a real fraud case).",
    thresholds: [0.5, 0.75],
    higherIsBetter: true,
    interpret: (v) =>
      v >= 0.85
        ? "High. The model catches most positive cases."
        : v >= 0.7
        ? "Moderate. Some positive cases are being missed."
        : "Low. Many real positives are going undetected.",
  },
  f1: {
    label: "F1 score",
    explanation: "The harmonic mean of precision and recall -- a single number balancing both.",
    goodWhen: "You want one number that summarizes a precision/recall tradeoff.",
    thresholds: [0.5, 0.75],
    higherIsBetter: true,
    interpret: (v) =>
      v >= 0.85
        ? "Excellent balance of precision and recall."
        : v >= 0.7
        ? "Good. Both precision and recall are reasonable."
        : v >= 0.5
        ? "Fair. One of precision or recall is likely weak."
        : "Poor. The model struggles to identify the positive class.",
  },
  f1_macro: {
    label: "F1 (macro)",
    explanation: "Average F1 across all classes, treating each class equally regardless of size.",
    goodWhen: "You care about performance on every class, not just the largest one.",
    thresholds: [0.5, 0.75],
    higherIsBetter: true,
    interpret: (v) =>
      v >= 0.8
        ? "Strong across all classes."
        : v >= 0.6
        ? "Decent overall, but check per-class breakdown for weak spots."
        : "Some classes are likely being handled poorly.",
  },
  roc_auc: {
    label: "ROC-AUC",
    explanation: "Area under the ROC curve. Measures how well the model ranks positives above negatives.",
    goodWhen: "Classes are imbalanced -- AUC isn't fooled by always predicting the majority class.",
    thresholds: [0.65, 0.8],
    higherIsBetter: true,
    interpret: (v) =>
      v >= 0.9
        ? "Excellent discrimination between classes."
        : v >= 0.8
        ? "Good. The model reliably separates the classes."
        : v >= 0.7
        ? "Fair. Better than random, but there's meaningful overlap between classes."
        : "Near random (0.5). The model isn't learning a useful signal.",
  },
  mae: {
    label: "MAE",
    explanation: "Mean absolute error -- average prediction mistake in the original units of the target.",
    goodWhen: "You want an intuitive 'how far off' number that isn't dominated by outliers.",
    thresholds: [Infinity, Infinity], // context-dependent
    higherIsBetter: false,
    interpret: (v) =>
      `On average, predictions are off by ${v.toFixed(2)} units. Compare this to the range and standard deviation of your target to judge if it's good.`,
  },
  rmse: {
    label: "RMSE",
    explanation: "Root mean squared error -- like MAE but penalizes large mistakes more harshly.",
    goodWhen: "Big misses are much worse than small misses.",
    thresholds: [Infinity, Infinity],
    higherIsBetter: false,
    interpret: (v) =>
      `RMSE is ${v.toFixed(2)}. If this is much larger than MAE, some predictions have large errors worth investigating.`,
  },
  r2: {
    label: "R-squared",
    explanation: "Fraction of the target's variance the model explains. 1.0 is perfect, 0 is baseline.",
    goodWhen: "You want a unit-free measure of how much better than guessing-the-mean you are.",
    thresholds: [0.3, 0.7],
    higherIsBetter: true,
    interpret: (v) =>
      v >= 0.85
        ? "Excellent. The model explains most of the variation in the target."
        : v >= 0.7
        ? "Good. Solid explanatory power."
        : v >= 0.5
        ? "Moderate. The model captures some patterns but misses a lot."
        : v >= 0.3
        ? "Weak. The model is better than guessing, but not by much."
        : "Very weak or negative. The model may be worse than simply predicting the average.",
  },
  silhouette_score: {
    label: "Silhouette",
    explanation: "Measures how well clusters are separated. -1 to 1; higher is better.",
    goodWhen: "You want to compare different numbers of clusters.",
    thresholds: [0.25, 0.5],
    higherIsBetter: true,
    interpret: (v) =>
      v >= 0.7
        ? "Strong cluster structure. Groups are well-separated."
        : v >= 0.5
        ? "Reasonable clusters with some overlap."
        : v >= 0.25
        ? "Weak structure. Clusters exist but overlap significantly."
        : "No meaningful cluster structure found.",
  },
};

// --- Helpers ---

export function getConcept(id: string): Concept | undefined {
  return concepts[id];
}

export function getGlossaryTerm(id: string): string | undefined {
  return glossary[id];
}

export function getMetricQuality(
  metricKey: string,
  value: number,
): "good" | "warn" | "poor" | "unknown" {
  const info = metricInfo[metricKey];
  if (!info) return "unknown";
  const [poor, warn] = info.thresholds;
  if (poor === Infinity) return "unknown"; // context-dependent metrics
  if (info.higherIsBetter) {
    if (value >= warn) return "good";
    if (value >= poor) return "warn";
    return "poor";
  } else {
    if (value <= warn) return "good";
    if (value <= poor) return "warn";
    return "poor";
  }
}
