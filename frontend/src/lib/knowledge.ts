/**
 * ML knowledge base used by the guided wizard.
 *
 * - `concepts`: long-form explanations rendered in expandable cards.
 * - `glossary`: short tooltip definitions for in-line jargon.
 * - `taskTypeInfo`: descriptions of classification / regression / clustering.
 * - `metricInfo`: per-metric explanations shown on the validation page.
 *
 * Keep entries plain-language. The audience is someone who has used
 * spreadsheets but never trained a model before.
 */

export interface Concept {
  id: string;
  title: string;
  short: string;
  long: string;
  example?: string;
  whenItMatters?: string;
}

export const concepts: Record<string, Concept> = {
  dataset_quality: {
    id: "dataset_quality",
    title: "Why dataset quality matters",
    short: "Models are only as good as the data they learn from.",
    long:
      "Machine-learning models look for patterns in your data. If columns are full of missing values, if every row has a unique ID-like value, or if a column never changes, the model can't learn anything useful from it. Cleaning these issues up before training will almost always improve your results.",
    example:
      "If you train a churn model on a dataset where 60% of the 'last_login' column is empty, the model will mostly learn to ignore that column — even if it's actually the most predictive signal.",
    whenItMatters:
      "Always check the dataset quality score before kicking off training. A grade of C or worse means you should investigate the highlighted columns first.",
  },

  task_type: {
    id: "task_type",
    title: "What is a task type?",
    short: "Choosing whether you're predicting a category, a number, or finding groups.",
    long:
      "ML tasks fall into a few buckets. Classification predicts which group a row belongs to (spam or not spam). Regression predicts a number on a continuous scale (house price). Clustering finds natural groupings without being told what they are. The task type determines which models, metrics and validation techniques apply.",
    example:
      "If your target column is 'churned' (true / false), that's binary classification. If it's 'lifetime_value' in dollars, that's regression. If you don't have a target column at all and just want to segment customers, that's clustering.",
    whenItMatters:
      "The wizard tries to detect this automatically from your target column, but it's worth confirming the recommendation before moving on.",
  },

  target_column: {
    id: "target_column",
    title: "What is a target column?",
    short: "The column the model is trying to predict.",
    long:
      "Your target column is the answer key. During training, the model sees the features and learns to map them to the target. When you later use the model, you'll feed in the features and the model will predict what the target should be. The target needs to actually exist in your historical data for supervised learning to work.",
    example:
      "If you're building a model to predict which customers will churn, your target column might be 'churned_within_30_days' with values true or false.",
    whenItMatters:
      "Pick the column you're actually trying to predict in production — not just one that's interesting. If you can't get this column at prediction time, the model is useless.",
  },

  feature_columns: {
    id: "feature_columns",
    title: "What are features?",
    short: "The input columns the model gets to look at.",
    long:
      "Features are the signals the model uses to predict the target. More features aren't always better — irrelevant or duplicate columns add noise and can slow training. The wizard recommends features that are statistically related to your target, but you may know domain reasons to include or exclude others.",
    example:
      "For a churn model, 'days_since_last_login' and 'support_tickets_last_30d' are good features. 'customer_id' is a bad feature because it's unique per row and tells the model nothing.",
    whenItMatters:
      "Be especially careful not to include features that 'leak' the answer. For example, including 'cancellation_date' when predicting churn is cheating — the model would only work after the customer has already churned.",
  },

  train_val_test: {
    id: "train_val_test",
    title: "Why split data into train, validation, and test?",
    short: "To honestly measure how well the model generalizes to new data.",
    long:
      "If you train and evaluate on the same rows, the model can simply memorize them and look perfect — but it will fail on real-world data. Instead, we hold out some rows the model never sees during training (the test set) and use those to measure real performance. The validation set is used to tune the model without contaminating the test set.",
    example:
      "A common split is 70% training / 15% validation / 15% test. With 10,000 rows, that's 7,000 rows the model learns from, 1,500 rows used to compare model variants, and 1,500 final rows you only check at the very end.",
    whenItMatters:
      "If your test accuracy is much lower than your training accuracy, the model is overfitting — it memorized the training rows instead of learning general patterns.",
  },

  overfitting: {
    id: "overfitting",
    title: "Overfitting",
    short: "When a model memorizes training data instead of learning patterns.",
    long:
      "An overfitted model gets near-perfect scores during training but performs badly on new data. It's like a student who memorizes practice questions verbatim instead of understanding the material — they ace the practice test but fail the real one. Overfitting happens when models are too complex for the amount of data, or when training runs too long.",
    whenItMatters:
      "Watch for a big gap between training and validation accuracy. The bigger the gap, the more overfitted the model.",
  },

  hyperparameters: {
    id: "hyperparameters",
    title: "Hyperparameters",
    short: "Settings that control how the model learns — not learned from the data.",
    long:
      "Unlike model weights (which are learned during training), hyperparameters are knobs you set before training starts. Examples include the number of trees in a random forest, the learning rate of gradient boosting, or how deep a tree can grow. Different hyperparameter values can produce very different models.",
    example:
      "A Random Forest with 10 trees trains in seconds but is less accurate. With 500 trees, it's slower but usually more accurate — up to a point.",
    whenItMatters:
      "Start with the 'balanced' preset. Only tune hyperparameters once you have a baseline you understand.",
  },

  feature_importance: {
    id: "feature_importance",
    title: "Feature importance",
    short: "Which inputs the model relied on most.",
    long:
      "After training, we can ask the model which features it found most useful. This is one of the best ways to sanity-check a model and explain its predictions to stakeholders. If the most important feature is something nonsensical, you probably have a data leakage bug.",
    whenItMatters:
      "Always look at feature importance after training. It's the easiest way to catch leakage and to build trust with non-technical reviewers.",
  },

  confusion_matrix: {
    id: "confusion_matrix",
    title: "Confusion matrix",
    short: "A grid showing where the model got predictions right and wrong.",
    long:
      "For classification problems, the confusion matrix counts how many predictions of each class were correct or wrong. Rows are the true labels, columns are the predicted labels. A model that's perfect at predicting two classes will have all of its predictions on the diagonal.",
    example:
      "If you're predicting 'churn' vs 'not churn' and your matrix shows you correctly caught 80 out of 100 churners but also wrongly flagged 30 non-churners as churners, that's a useful tradeoff to discuss with the business.",
    whenItMatters:
      "Single-number metrics like accuracy can hide very lopsided errors. Always look at the matrix.",
  },
};

// --- Glossary (one-liners shown in tooltips) ---

export const glossary: Record<string, string> = {
  accuracy: "Percentage of predictions that were correct.",
  precision: "Of the rows the model flagged as positive, what percent really were.",
  recall: "Of the rows that really were positive, what percent the model caught.",
  f1: "Single-number balance between precision and recall (harmonic mean).",
  roc_auc:
    "Area under the ROC curve. 1.0 is perfect, 0.5 is no better than guessing. Useful for ranking models on imbalanced data.",
  mae: "Mean Absolute Error — average size of the prediction mistake, in the same units as the target.",
  rmse:
    "Root Mean Squared Error — like MAE but penalizes big mistakes more. Same units as the target.",
  r2: "R-squared — fraction of the target's variance explained by the model. 1.0 is perfect, 0 means the model is no better than guessing the mean.",
  imputation:
    "Filling in missing values so the model can use the row. Mean / median / zero are common strategies.",
  scaling:
    "Putting numeric features on a similar scale so models like logistic regression don't get dominated by big-magnitude columns.",
  encoding:
    "Turning categorical text values into numbers the model can use (one-hot encoding is the most common).",
  random_state:
    "A seed that makes random parts of training reproducible. Set it to any number; the value itself doesn't matter.",
  n_estimators: "How many trees to train in the ensemble. More trees = slower but usually more accurate.",
  max_depth: "Maximum depth of each decision tree. Smaller = simpler = less overfitting.",
  learning_rate:
    "How much each new tree adjusts the prediction. Smaller values train more carefully (often paired with more trees).",
};

// --- Task type metadata ---

export const taskTypeInfo: Record<
  string,
  { label: string; tagline: string; description: string; examples: string[]; metric: string }
> = {
  classification: {
    label: "Classification",
    tagline: "Predict which group a row belongs to",
    description:
      "Use classification when your target is a category — yes/no, fraud/legit, A/B/C. The model outputs the most likely class and (optionally) a confidence score.",
    examples: [
      "Will this customer churn next month?",
      "Is this transaction fraudulent?",
      "Which product category does this listing belong to?",
    ],
    metric: "Accuracy, precision, recall, F1, ROC-AUC",
  },
  regression: {
    label: "Regression",
    tagline: "Predict a number on a continuous scale",
    description:
      "Use regression when your target is a number that could take any value within a range — dollar amounts, weights, durations. The model outputs the predicted number directly.",
    examples: [
      "How much will this house sell for?",
      "How many units of this SKU will we ship next week?",
      "How long until this machine needs maintenance?",
    ],
    metric: "MAE, RMSE, R-squared",
  },
  clustering: {
    label: "Clustering",
    tagline: "Find natural groups without labels",
    description:
      "Use clustering when you don't have a target column but want to segment your rows into groups based on similarity. There's no right answer — the model finds whatever structure is in the data.",
    examples: [
      "Segment customers into personas for marketing",
      "Group product reviews by theme",
      "Detect outlier transactions without labelled fraud examples",
    ],
    metric: "Silhouette score, inertia",
  },
};

// --- Metric explanations (used by the validation page) ---

export const metricInfo: Record<string, { label: string; explanation: string; goodWhen: string }> = {
  accuracy: {
    label: "Accuracy",
    explanation: "The fraction of predictions that exactly matched the true label.",
    goodWhen: "Classes are roughly balanced and all errors cost about the same.",
  },
  precision: {
    label: "Precision",
    explanation: "Of all rows the model predicted as positive, the fraction that really were.",
    goodWhen: "False positives are costly (e.g., incorrectly flagging a legit transaction as fraud).",
  },
  recall: {
    label: "Recall",
    explanation: "Of all rows that really are positive, the fraction the model caught.",
    goodWhen: "False negatives are costly (e.g., missing a real fraud case).",
  },
  f1: {
    label: "F1 score",
    explanation: "The harmonic mean of precision and recall — a single number balancing both.",
    goodWhen: "You want one number that summarizes a precision/recall tradeoff.",
  },
  roc_auc: {
    label: "ROC-AUC",
    explanation:
      "Area under the ROC curve. Measures how well the model ranks positives above negatives.",
    goodWhen: "Classes are imbalanced — AUC isn't fooled by always predicting the majority class.",
  },
  mae: {
    label: "MAE",
    explanation: "Mean absolute error — average prediction mistake in the original units of the target.",
    goodWhen: "You want an intuitive 'how far off' number that isn't dominated by outliers.",
  },
  rmse: {
    label: "RMSE",
    explanation: "Root mean squared error — like MAE but penalizes large mistakes more harshly.",
    goodWhen: "Big misses are much worse than small misses.",
  },
  r2: {
    label: "R-squared",
    explanation: "Fraction of the target's variance the model explains. 1.0 is perfect, 0 is baseline.",
    goodWhen: "You want a unit-free measure of how much better than guessing-the-mean you are.",
  },
};

// --- Helpers ---

export function getConcept(id: string): Concept | undefined {
  return concepts[id];
}

export function getGlossaryTerm(id: string): string | undefined {
  return glossary[id];
}
