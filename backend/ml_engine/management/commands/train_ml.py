from django.core.management.base import BaseCommand
from ml_engine.service import retrain_models


class Command(BaseCommand):
    help = 'Train and persist all CPMS Machine Learning models and evaluation metrics.'

    def handle(self, *args, **options):
        self.stdout.write('Training CPMS ML suite...')
        meta = retrain_models()
        ds = meta['dataset']
        cat = meta['category_classifier']
        prio = meta['priority_classifier']
        reg = meta['resolution_regressor']
        self.stdout.write(
            self.style.SUCCESS(
                f"Done! Samples={ds['total_samples']} (curated={ds['curated_samples']}, db={ds['live_db_samples']}) | "
                f"Category [{cat['selected_model']}]: Acc={cat['metrics']['test_accuracy']:.3f}, F1={cat['metrics']['test_macro_f1']:.3f} | "
                f"Dept Acc={cat['department_accuracy']:.3f} | "
                f"Priority [{prio['selected_model']}]: Acc={prio['metrics']['test_accuracy']:.3f} | "
                f"ETA [{reg['selected_model']}]: MAE={reg['metrics']['mae_hours']:.2f}h"
            )
        )
